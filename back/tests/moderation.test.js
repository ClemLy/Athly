'use strict';

// Blocage et signalement d'un compte (#86).

const { execFile } = require('child_process');
const path     = require('path');
const request  = require('supertest');
const mongoose = require('mongoose');
const jwt      = require('jsonwebtoken');

jest.mock('../services/push.service', () => ({
  ...jest.requireActual('../services/push.service'),
  sendPushToUser: jest.fn().mockResolvedValue(true),
}));
const { sendPushToUser } = require('../services/push.service');
const app      = require('../app');
const config   = require('../config/env');
const User          = require('../models/User');
const Workout       = require('../models/Workout');
const Friendship    = require('../models/Friendship');
const StreakGroup   = require('../models/StreakGroup');
const ActivityEvent = require('../models/ActivityEvent');
const WorkoutLobby  = require('../models/WorkoutLobby');
const UserBlock     = require('../models/UserBlock');
const Report        = require('../models/Report');

const viderTout = () => Promise.all(Object.values(mongoose.connection.models).map((m) => m.deleteMany({})));
let n = 0;
async function compte(pseudo) {
  n += 1;
  const user = await User.create({
    pseudo, discriminator: String(1000 + n), email: `moderation${n}@test.fr`, password: 'x', isVerified: true, lastActiveAt: new Date(),
  });
  const token = jwt.sign({ id: user._id }, config.jwtSecret);
  const appel = (methode) => (url, corps) => {
    const req = request(app)[methode](`/api${url}`).set('Authorization', `Bearer ${token}`);
    return corps ? req.send(corps) : req;
  };
  return { id: String(user._id), tag: `${pseudo}#${1000 + n}`, get: appel('get'), post: appel('post'), put: appel('put'), del: appel('delete') };
}
const amis = (x, y) => Friendship.create({ requester: x.id, recipient: y.id, status: 'accepted' });
const bloquer = (x, y) => x.post('/moderation/blocks', { userId: y.id });

describe('Blocage et signalement', () => {
  let alice;
  let bob;
  let carol;

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
    await Report.init();
  });
  beforeEach(async () => {
    await viderTout();
    sendPushToUser.mockClear();
    [alice, bob, carol] = [await compte('Alice'), await compte('Bob'), await compte('Carol')];
  });
  afterAll(async () => {
    await viderTout();
    await mongoose.connection.close();
  });

  describe('blocage', () => {
    it("retire l'amitié, les demandes et les invitations entre les deux, sans toucher aux autres", async () => {
      await amis(alice, bob);
      await amis(alice, carol);
      await StreakGroup.create({ members: [alice.id], pendingInvites: [bob.id, carol.id] });
      const salon = await WorkoutLobby.create({
        creatorId: bob.id, members: [{ user: bob.id }], memberCount: 1,
        invitedUsers: [{ user: alice.id, by: bob.id }, { user: carol.id, by: bob.id }],
      });

      expect((await bloquer(alice, bob)).statusCode).toBe(200);

      expect(await Friendship.countDocuments()).toBe(1);
      expect((await StreakGroup.findOne()).pendingInvites.map(String)).toEqual([carol.id]);
      expect((await WorkoutLobby.findById(salon._id)).invitedUsers.map((i) => String(i.user))).toEqual([carol.id]);
      expect((await alice.get('/friends/list')).body.friends.map((f) => f.user.pseudo)).toEqual(['Carol']);
    });

    it.each([['la personne qui bloque', 0], ['la personne bloquée', 1]])(
      'coupe demande, recherche, profil et invitations pour %s', async (_nom, i) => {
        await amis(alice, bob);
        await bloquer(alice, bob);
        const [moi, autre] = i === 0 ? [alice, bob] : [bob, alice];

        const demande = await moi.post('/friends/request', { friendId: autre.id });
        const inconnu = await moi.post('/friends/request', { friendId: String(new mongoose.Types.ObjectId()) });
        expect(demande.statusCode).toBe(404);
        expect(demande.body.message).toBe(inconnu.body.message);
        expect((await moi.get(`/friends/search?q=${encodeURIComponent(autre.tag)}`)).body.results).toEqual([]);
        expect((await moi.get(`/friends/profile/${autre.id}`)).statusCode).toBe(403);
        expect((await moi.post('/groups/invite', { friendIds: [autre.id] })).statusCode).toBe(403);
        const salon = (await moi.post('/lobby/create')).body.lobby;
        expect((await moi.post(`/lobby/${salon._id}/invite`, { friendId: autre.id })).statusCode).toBe(403);
        expect(await Friendship.countDocuments()).toBe(0);
        expect(sendPushToUser).not.toHaveBeenCalled();
      },
    );

    it('bloque depuis une demande reçue, qui disparaît', async () => {
      await bob.post('/friends/request', { friendId: alice.id });
      expect((await bloquer(alice, bob)).statusCode).toBe(200);
      expect((await alice.get('/friends/pending')).body.requests).toEqual([]);
      expect((await bob.get('/friends/pending')).body.sent).toEqual([]);
    });

    it("une demande envoyée au même instant qu'un blocage ne reste pas", async () => {
      await StreakGroup.create({ members: [alice.id, bob.id] });
      for (let i = 0; i < 5; i += 1) {
        await Promise.all([bob.post('/friends/request', { friendId: alice.id }), bloquer(alice, bob)]);
        expect(await Friendship.countDocuments()).toBe(0);
        await alice.del(`/moderation/blocks/${bob.id}`);
      }
    });

    it('se retire, sans rétablir l\'amitié, et seulement par la personne qui l\'a posé', async () => {
      await amis(alice, bob);
      await bloquer(alice, bob);
      await bloquer(alice, bob);
      const liste = (await alice.get('/moderation/blocks')).body;
      expect(liste.count).toBe(1);
      expect(Object.keys(liste.blocks[0].user).sort()).toEqual(['_id', 'discriminator', 'pseudo']);
      expect((await bob.get('/moderation/blocks')).body.blocks).toEqual([]);

      await bob.del(`/moderation/blocks/${alice.id}`);
      expect(await UserBlock.countDocuments()).toBe(1);

      expect((await alice.del(`/moderation/blocks/${bob.id}`)).statusCode).toBe(200);
      expect((await alice.get('/friends/list')).body.friends).toEqual([]);
      expect((await bob.post('/friends/request', { friendId: alice.id })).statusCode).toBe(201);
    });

    it('un ami commun peut encore inviter les deux dans une séance Multi', async () => {
      await amis(carol, alice);
      await amis(carol, bob);
      await UserBlock.create({ blocker: alice.id, blocked: bob.id });
      const salon = (await carol.post('/lobby/create')).body.lobby._id;
      for (const invite of [alice, bob]) {
        expect((await carol.post(`/lobby/${salon}/invite`, { friendId: invite.id })).statusCode).toBe(200);
        expect((await invite.get('/lobby/invites')).body.invites).toHaveLength(1);
        expect((await invite.post(`/lobby/${salon}/join`)).statusCode).toBe(200);
      }
    });

    it('refuse son propre compte, un compte sans lien et un identifiant invalide', async () => {
      expect((await bloquer(alice, alice)).statusCode).toBe(422);
      expect((await bloquer(alice, bob)).statusCode).toBe(404);
      expect((await bloquer(alice, { id: 'abc' })).statusCode).toBe(404);
      expect((await alice.post('/moderation/blocks', { userId: { $ne: null } })).statusCode).toBe(400);
      expect(await UserBlock.countDocuments()).toBe(0);
    });
  });

  describe('dans un groupe commun', () => {
    let groupe;
    beforeEach(async () => {
      groupe = await StreakGroup.create({ members: [alice.id, bob.id, carol.id], currentStreak: 3, lastValidatedDate: new Date() });
      await ActivityEvent.create([
        { group: groupe._id, actor: bob.id, type: 'pr_broken', message: 'Record de Bob' },
        { group: groupe._id, actor: carol.id, type: 'pr_broken', message: 'Record de Carol', reactions: [{ user: bob.id, emoji: 'bravo' }, { user: alice.id, emoji: 'bravo' }] },
      ]);
      expect((await bloquer(alice, bob)).statusCode).toBe(200);
    });

    it('chacun garde sa place et la série ne change pas', async () => {
      const { group } = (await alice.get('/groups/my-group')).body;
      expect(group.members).toHaveLength(3);
      expect(group.currentStreak).toBe(3);
      expect((await bob.post('/groups/leave')).statusCode).toBe(200);
    });

    it("plus de secousse, de réaction ni d'activité entre les deux, dans les deux sens", async () => {
      const [deBob, deCarol] = await ActivityEvent.find().sort('message').then((l) => [l.find((e) => /Bob/.test(e.message)), l.find((e) => /Carol/.test(e.message))]);
      for (const [moi, autre] of [[alice, bob], [bob, alice]]) {
        expect((await moi.post(`/groups/${groupe._id}/shake/${autre.id}`)).statusCode).toBe(422);
        const { group } = (await moi.get('/groups/my-group')).body;
        const meteo = Object.fromEntries(group.members.map((m) => [m.pseudo, m.weatherStatus]));
        expect(meteo[autre === bob ? 'Bob' : 'Alice']).toBeNull();
        expect(meteo.Carol).toBe('ready');
      }
      expect((await alice.post(`/activity/${deBob._id}/react`, { emoji: 'bravo' })).statusCode).toBe(404);
      expect(sendPushToUser).not.toHaveBeenCalled();

      const flux = (await alice.get('/activity/feed')).body.events;
      expect(flux.map((e) => e.message)).toEqual(['Record de Carol']);
      expect(flux[0].reactions.map((r) => r.user.pseudo)).toEqual(['Alice']);
      expect((await alice.post(`/activity/${deCarol._id}/react`, { emoji: 'respect' })).statusCode).toBe(200);
    });

    it('le reste du groupe secoue et voit tout le monde', async () => {
      expect((await carol.post(`/groups/${groupe._id}/shake/${bob.id}`)).statusCode).toBe(200);
      expect((await carol.get('/activity/feed')).body.events).toHaveLength(1);
      const { group } = (await carol.get('/groups/my-group')).body;
      expect(group.members.map((m) => m.weatherStatus)).toEqual(['ready', 'ready', 'ready']);
    });

    it("une série cassée ou à valider ne montre pas l'autre", async () => {
      await StreakGroup.updateOne({ _id: groupe._id }, { shameBreakers: [bob.id, carol.id], lastValidatedDate: null });
      expect((await alice.get('/groups/my-group')).body.group.shameBreakers.map((b) => b.pseudo)).toEqual(['Carol']);
      await Workout.create({ user: alice.id, name: 'Séance', status: 'finished', durationSeconds: 1800 });
      const res = await alice.post(`/groups/${groupe._id}/check-streak`);
      expect(res.body).toMatchObject({ allValidated: false, pendingMembers: [carol.id] });
    });
  });

  describe('signalement', () => {
    const signaler = (x, y, corps = {}) => x.post('/moderation/reports', { userId: y.id, reason: 'harcelement', ...corps });

    it('enregistre le motif et le texte, sans rien envoyer à la personne visée', async () => {
      await amis(alice, bob);
      expect((await signaler(alice, bob, { text: '  Messages répétés.  ' })).statusCode).toBe(201);
      expect(await Report.findOne().lean()).toMatchObject({ reason: 'harcelement', text: 'Messages répétés.', status: 'open', handledAt: null });
      expect(sendPushToUser).not.toHaveBeenCalled();
      expect(JSON.stringify((await bob.get('/users/me')).body)).not.toMatch(/signal|report/i);
      expect((await alice.get('/friends/list')).body.friends).toHaveLength(1);
    });

    it('reste possible après un blocage', async () => {
      await amis(alice, bob);
      await bloquer(alice, bob);
      expect((await signaler(alice, bob)).statusCode).toBe(201);
      // La personne bloquée, elle, n'a plus de lien.
      expect((await signaler(bob, alice)).statusCode).toBe(404);
    });

    it('un seul en cours par personne, même en double appui, puis de nouveau après traitement', async () => {
      await amis(alice, bob);
      const codes = (await Promise.all([signaler(alice, bob), signaler(alice, bob)])).map((r) => r.statusCode).sort();
      expect(codes).toEqual([201, 409]);
      await Report.updateMany({}, { status: 'handled', handledAt: new Date() });
      expect((await signaler(alice, bob)).statusCode).toBe(201);
    });

    it('cinq par jour au plus', async () => {
      const cibles = await Promise.all(Array.from({ length: 6 }, (_, i) => compte(`Cible${i}`)));
      for (const c of cibles) await amis(alice, c);
      const codes = [];
      for (const c of cibles) codes.push((await signaler(alice, c)).statusCode);
      expect(codes).toEqual([201, 201, 201, 201, 201, 429]);
      await Report.collection.updateMany({}, { $set: { createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) } });
      expect((await signaler(alice, cibles[5])).statusCode).toBe(201);
    });

    it.each([
      ['un motif inconnu', { reason: 'moche' }], ['un motif absent', { reason: undefined }],
      ['un texte trop long', { text: 'a'.repeat(301) }], ['un statut imposé', { status: 'handled' }],
    ])('refuse %s', async (_nom, corps) => {
      await amis(alice, bob);
      expect((await signaler(alice, bob, corps)).statusCode).toBe(400);
      expect(await Report.countDocuments()).toBe(0);
    });
  });

  describe('script de lecture', () => {
    const lancer = (args, env = {}) => new Promise((resolve) => {
      execFile(process.execPath, [path.join(__dirname, '../scripts/signalements.js'), ...args], {
        env: { PATH: process.env.PATH, MONGO_URI_SIGNALEMENTS: process.env.MONGO_URI, BASE_CIBLE: mongoose.connection.name, ...env },
      }, (err, stdout, stderr) => resolve({ code: err ? err.code : 0, stdout, stderr }));
    });

    it('liste, marque comme traité, et neutralise les caractères de contrôle', async () => {
      const r = await Report.create({ reporter: alice.id, reported: bob.id, reason: 'pseudo', text: 'Ligne 1\nFaux\u001b[2J\u202Etexte' });
      const liste = await lancer([]);
      expect(liste.code).toBe(0);
      expect(liste.stdout).toContain('1 signalement(s) à traiter');
      expect(liste.stdout).toContain(`Visé    : ${bob.tag} (${bob.id})`);
      expect(liste.stdout).toContain(`Auteur  : ${alice.tag}`);
      expect(liste.stdout).toContain('Détail  : Ligne 1 Faux [2J texte');
      expect(liste.stdout).not.toMatch(/@test\.fr|mongodb/);

      expect((await lancer(['--traiter', String(r._id)])).stdout).toBe(`Signalement ${r._id} marqué comme traité.\n`);
      expect(await Report.findById(r._id)).toMatchObject({ status: 'handled', handledAt: expect.any(Date) });
      expect((await lancer([])).stdout).toBe('0 signalement(s) à traiter\n');
      expect((await lancer(['--tous'])).stdout).toMatch(/traité le/);
      expect((await lancer(['--traiter', String(r._id)])).code).toBe(1);
    });

    it('refuse une autre base, une option inconnue et un identifiant invalide', async () => {
      expect((await lancer([], { BASE_CIBLE: 'autre' })).code).toBe(1);
      expect((await lancer(['--supprimer'])).code).toBe(1);
      expect((await lancer(['--traiter'])).code).toBe(1);
      expect((await lancer(['--traiter', 'abc'])).code).toBe(1);
      expect((await lancer([], { MONGO_URI_SIGNALEMENTS: '' })).stderr).toBe('ÉCHEC : MONGO_URI_SIGNALEMENTS et BASE_CIBLE sont obligatoires.\n');
    });
  });
});
