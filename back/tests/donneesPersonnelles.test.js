'use strict';

// Données personnelles (#70) : effacement d'un compte dans toutes les collections,
// effacement des données physiques, et champs visibles par les autres comptes.

const request  = require('supertest');
const mongoose = require('mongoose');
const app      = require('../app');
const User           = require('../models/User');
const Workout        = require('../models/Workout');
const Friendship     = require('../models/Friendship');
const StreakGroup    = require('../models/StreakGroup');
const WeightHistory  = require('../models/WeightHistory');
const ExerciseRecord = require('../models/ExerciseRecord');
const ActivityEvent  = require('../models/ActivityEvent');
const WorkoutLobby   = require('../models/WorkoutLobby');
const CloudItem      = require('../models/CloudItem');
const UserBlock      = require('../models/UserBlock');
const Report         = require('../models/Report');

const PASSWORD = 'Password123!';

async function compte(pseudo) {
  const email = `${pseudo.toLowerCase()}@athly.fr`;
  await request(app).post('/api/auth/register').send({ pseudo, email, password: PASSWORD });
  await User.updateOne({ email }, { isVerified: true });
  const { body } = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
  const user = await User.findOne({ email });
  return { id: user._id, email, pseudo, auth: { Authorization: `Bearer ${body.token}` } };
}

const viderTout = () => Promise.all(Object.values(mongoose.connection.models).map((m) => m.deleteMany({})));

// Collections où une des valeurs apparaît, à n'importe quelle profondeur.
async function collectionsContenant(valeurs) {
  const trouvees = [];
  for (const model of Object.values(mongoose.connection.models)) {
    const texte = JSON.stringify(await model.collection.find({}).toArray());
    if (valeurs.some((v) => texte.includes(String(v)))) trouvees.push(model.modelName);
  }
  return trouvees.sort();
}

describe('Données personnelles', () => {
  let alice;
  let bob;

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
  });

  beforeEach(async () => {
    await viderTout();
    alice = await compte('AliceDonnees');
    bob = await compte('BobDonnees');
  });

  afterAll(async () => {
    await viderTout();
    await mongoose.connection.close();
  });

  describe('suppression du compte', () => {
    // Alice est placée dans chaque champ qui peut désigner un compte.
    async function remplir() {
      const seance = await Workout.create({ user: alice.id, name: 'Séance' });
      await ExerciseRecord.create({ user: alice.id, workout: seance._id, exerciceNom: 'Squat', series: [{ poids: 60, repetitions: 5 }] });
      await WeightHistory.create({ user: alice.id, weight: 61 });
      await CloudItem.create({ user: alice.id, kind: 'logs', clientId: 'log-1', data: { id: 'log-1' } });
      await Friendship.create({ requester: alice.id, recipient: bob.id, status: 'accepted' });
      const groupe = await StreakGroup.create({
        members: [alice.id, bob.id], shameBreakers: [alice.id],
        shakes: [{ from: alice.id, to: bob.id }, { from: bob.id, to: alice.id }],
      });
      await StreakGroup.create({ members: [bob.id], pendingInvites: [alice.id] });
      await ActivityEvent.create({ group: groupe._id, actor: alice.id, type: 'pr_broken', message: `${alice.pseudo} a battu son record.` });
      await ActivityEvent.create({ group: groupe._id, actor: bob.id, type: 'pr_broken', message: 'Record.', reactions: [{ user: alice.id, emoji: 'bravo' }] });
      await WorkoutLobby.create({ creatorId: alice.id, members: [{ user: alice.id }], memberCount: 1 });
      await WorkoutLobby.create({ creatorId: bob.id, members: [{ user: bob.id }, { user: alice.id }], memberCount: 2 });
      await WorkoutLobby.create({
        creatorId: bob.id, members: [{ user: bob.id }], memberCount: 1,
        invitedUsers: [{ user: alice.id, by: bob.id }],
      });
      const carol = await compte('CarolDonnees');
      await WorkoutLobby.create({
        creatorId: bob.id, members: [{ user: bob.id }], memberCount: 1,
        invitedUsers: [{ user: carol.id, by: alice.id }],
      });
      await User.updateOne({ _id: bob.id }, { referredBy: alice.id });
      await UserBlock.create([{ blocker: alice.id, blocked: bob.id }, { blocker: bob.id, blocked: alice.id }]);
      await Report.create([
        { reporter: alice.id, reported: bob.id, reason: 'autre' },
        { reporter: bob.id, reported: alice.id, reason: 'pseudo', status: 'handled', handledAt: new Date() },
      ]);
    }

    it("ne laisse ni identifiant, ni email, ni pseudo dans aucune collection", async () => {
      await remplir();
      const traces = [alice.id, alice.email, alice.pseudo];
      // Un modèle ajouté sans être rempli ici fait échouer cette ligne.
      expect(await collectionsContenant(traces)).toEqual(Object.keys(mongoose.connection.models).sort());

      const res = await request(app).delete('/api/users/delete-account').set(alice.auth);
      expect(res.statusCode).toBe(200);

      expect(await collectionsContenant(traces)).toEqual([]);
      expect(await User.exists({ _id: bob.id })).not.toBeNull();
      expect((await request(app).get('/api/users/me').set(alice.auth)).statusCode).toBe(401);
    });
  });

  describe('données physiques', () => {
    it('null efface la valeur enregistrée', async () => {
      const valeurs = { poids: 61, poidsCible: 58, taille: 168, age: 25, rythme: 3, sexe: 'F' };
      await request(app).put('/api/users/me').set(alice.auth).send({ ...valeurs, healthConsent: true });

      const res = await request(app).put('/api/users/me').set(alice.auth)
        .send(Object.fromEntries(Object.keys(valeurs).map((k) => [k, null])));
      expect(res.statusCode).toBe(200);

      const enBase = await User.collection.findOne({ _id: alice.id });
      for (const champ of Object.keys(valeurs)) expect(enBase).not.toHaveProperty(champ);
      expect(enBase.pseudo).toBe(alice.pseudo);
    });
  });

  describe("accord pour les données physiques", () => {
    const profil = (corps) => request(app).put('/api/users/me').set(alice.auth).send(corps);
    const peser = (corps) => request(app).post('/api/weight').set(alice.auth).send(corps);
    const lire = () => User.findById(alice.id).lean();

    it.each([['poids', 61], ['poidsCible', 58], ['taille', 168], ['age', 25], ['sexe', 'F']])(
      "%s : refusé sans accord, accepté avec, puis plus demandé", async (champ, valeur) => {
        const refus = await profil({ [champ]: valeur });
        expect(refus.statusCode).toBe(403);
        expect(refus.body.code).toBe('HEALTH_CONSENT_REQUIRED');
        expect(await lire()).not.toHaveProperty(champ);

        expect((await profil({ [champ]: valeur, healthConsent: true })).statusCode).toBe(200);
        const user = await lire();
        expect(user[champ]).toBe(valeur);
        expect(user.healthConsentAt).toBeInstanceOf(Date);
        expect(user).not.toHaveProperty('healthConsent');

        expect((await profil({ poids: 70 })).statusCode).toBe(200);
        expect((await lire()).healthConsentAt).toEqual(user.healthConsentAt);
      },
    );

    it('une pesée suit la même règle', async () => {
      expect((await peser({ weight: 61 })).statusCode).toBe(403);
      expect(await WeightHistory.countDocuments()).toBe(0);
      expect((await peser({ weight: 61, healthConsent: true })).statusCode).toBe(201);
      expect((await peser({ weight: 62 })).statusCode).toBe(201);
    });

    it("un compte existant garde ses données et le reste de son profil modifiable sans accord", async () => {
      await User.updateOne({ _id: alice.id }, { poids: 61, taille: 168 });
      // Le formulaire renvoie aussi les valeurs déjà enregistrées.
      expect((await profil({ pseudo: 'AliceBis', rythme: 3, poids: 61, taille: 168 })).statusCode).toBe(200);
      expect((await lire()).poids).toBe(61);
      expect((await profil({ poids: 62 })).statusCode).toBe(403);
      expect((await profil({ poids: null })).statusCode).toBe(200);
    });

    it('un refus ne passe pas pour un accord', async () => {
      expect((await profil({ poids: 61, healthConsent: false })).statusCode).toBe(400);
    });

    it("l'effacement retire les données physiques, les pesées et l'accord, sans toucher à un autre compte", async () => {
      const naissance = (corps) => request(app).post('/api/rewards/birthdate').set(alice.auth).send(corps);
      await profil({ poids: 61, poidsCible: 58, taille: 168, age: 25, sexe: 'F', rythme: 3, healthConsent: true });
      await peser({ weight: 60 });
      expect((await naissance({ birthdate: '2000-05-05' })).body.chestKeyAdded).toBe(true);
      await WeightHistory.create({ user: bob.id, weight: 80 });

      const res = await request(app).delete('/api/users/me/health').set(alice.auth);
      expect(res.statusCode).toBe(200);

      const user = await lire();
      for (const champ of ['poids', 'poidsCible', 'taille', 'age', 'sexe', 'birthdate']) expect(user).not.toHaveProperty(champ);
      expect(user).toMatchObject({ healthConsentAt: null, isBirthdateSet: false, rythme: 3 });
      expect(await WeightHistory.countDocuments({ user: alice.id })).toBe(0);
      expect(await WeightHistory.countDocuments({ user: bob.id })).toBe(1);
      expect((await peser({ weight: 61 })).statusCode).toBe(403);

      // La date peut être saisie de nouveau, sans second coffre.
      const retour = await naissance({ birthdate: '2000-05-05' });
      expect(retour.statusCode).toBe(200);
      expect(retour.body.chestKeyAdded).toBe(false);
      expect((await lire()).inventory.find((i) => i.itemType === 'CHEST_KEY').quantity).toBe(1);
    });
  });

  describe('visibilité', () => {
    it("la date de dernière activité n'est pas envoyée aux membres du groupe", async () => {
      await StreakGroup.create({ members: [alice.id, bob.id] });
      await StreakGroup.create({ members: [alice.id], pendingInvites: [bob.id] });
      await User.updateOne({ _id: alice.id }, { lastActiveAt: new Date() });

      const res = await request(app).get('/api/groups/my-group').set(bob.auth);
      expect(res.statusCode).toBe(200);
      const vueAlice = res.body.group.members.find((m) => m._id === String(alice.id));
      expect(vueAlice.weatherStatus).toBe('ready');
      expect(res.body.invites).toHaveLength(1);
      expect(JSON.stringify(res.body)).not.toContain('lastActiveAt');
    });
  });

  describe('jeton de notification', () => {
    it("un appareil n'est rattaché qu'au dernier compte connecté", async () => {
      const pushToken = 'ExponentPushToken[appareil-partage]';
      await request(app).put('/api/users/me/push-token').set(alice.auth).send({ pushToken });
      await request(app).put('/api/users/me/push-token').set(bob.auth).send({ pushToken });

      expect((await User.findById(alice.id)).pushToken).toBeNull();
      expect((await User.findById(bob.id)).pushToken).toBe(pushToken);
    });
  });
});
