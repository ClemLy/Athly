'use strict';

// Actions simultanées dans un salon Multi (#74). Liste des cas : docs/CONCURRENCE-MULTI.md.

const request      = require('supertest');
const mongoose     = require('mongoose');
const jwt          = require('jsonwebtoken');
const app          = require('../app');
const User         = require('../models/User');
const Friendship   = require('../models/Friendship');
const WorkoutLobby = require('../models/WorkoutLobby');

const ROUNDS = 8;
const post = (url, who, body) => request(app).post(url).set('Authorization', `Bearer ${who.token}`).send(body || {});

describe('Séance Multi : actions simultanées', () => {
  let host;
  let friends;

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
    await Promise.all([User.deleteMany({}), Friendship.deleteMany({}), WorkoutLobby.deleteMany({})]);
    const players = await User.create(Array.from({ length: 7 }, (_, i) => ({
      pseudo: `Joueur${i}`, discriminator: `100${i}`, email: `joueur${i}@test.fr`, password: 'x'.repeat(60),
      isVerified: true, referralCode: `ATH-TEST${i}`,
    })));
    [host, ...friends] = players.map((u) => ({ id: String(u._id), token: jwt.sign({ id: u._id }, process.env.JWT_SECRET) }));
    await Friendship.create(friends.map((f) => ({ requester: host.id, recipient: f.id, status: 'accepted' })));
  });

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await Promise.all([User.deleteMany({}), Friendship.deleteMany({}), WorkoutLobby.deleteMany({})]);
    await mongoose.connection.close();
  });

  const lobbyOf = (players, status, memberStatus) => WorkoutLobby.create({
    creatorId: players[0].id, status, memberCount: players.length,
    members: players.map((p, i) => ({ user: p.id, status: Array.isArray(memberStatus) ? memberStatus[i] : memberStatus })),
  });
  const read = (id) => WorkoutLobby.findOne({ _id: id }).lean();
  const ids = (lobby) => lobby.members.map((m) => String(m.user));

  // Rejoue la même course plusieurs fois : l'ordre d'arrivée change d'un tour à l'autre.
  async function race(setup, actions, check) {
    for (let i = 0; i < ROUNDS; i += 1) {
      const lobby = await setup();
      const responses = await Promise.all(actions(`/api/lobby/${lobby._id}`));
      responses.forEach((r) => expect(r.statusCode).toBeLessThan(500));
      await check(await read(lobby._id), responses);
    }
  }

  it('C1. deux amis rejoignent ensemble : les deux sont membres et comptés', () => race(
    () => lobbyOf([host], 'waiting', 'waiting'),
    (url) => [post(`${url}/join`, friends[0]), post(`${url}/join`, friends[1])],
    (lobby) => {
      expect(lobby.members).toHaveLength(3);
      expect(lobby.memberCount).toBe(3);
    },
  ));

  it('C2. deux amis visent la dernière place : un seul entre', () => race(
    () => lobbyOf([host, ...friends.slice(0, 3)], 'waiting', 'waiting'),
    (url) => [post(`${url}/join`, friends[3]), post(`${url}/join`, friends[4])],
    (lobby, res) => {
      expect(lobby.members).toHaveLength(5);
      expect(lobby.memberCount).toBe(5);
      expect(res.map((r) => r.statusCode).sort()).toEqual([200, 422]);
    },
  ));

  it("C3. double appui sur « Rejoindre » : le joueur n'entre qu'une fois", () => race(
    () => lobbyOf([host], 'waiting', 'waiting'),
    (url) => [post(`${url}/join`, friends[0]), post(`${url}/join`, friends[0]), post(`${url}/ready`, friends[0])],
    (lobby) => {
      expect(ids(lobby)).toEqual([host.id, friends[0].id]);
      expect(lobby.memberCount).toBe(2);
      expect(lobby.members[1].status).toBe('ready');
    },
  ));

  it('C4. les deux derniers se déclarent prêts ensemble : la séance démarre', () => race(
    () => lobbyOf([host, friends[0]], 'waiting', 'waiting'),
    (url) => [post(`${url}/ready`, host), post(`${url}/ready`, friends[0])],
    (lobby, res) => {
      expect(lobby.status).toBe('active');
      expect(res.map((r) => r.statusCode)).toEqual([200, 200]);
    },
  ));

  it("C5. un ami rejoint pendant le démarrage : jamais de membre « en attente » dans une séance démarrée", () => race(
    () => lobbyOf([host, friends[0]], 'waiting', ['waiting', 'ready']),
    (url) => [post(`${url}/ready`, host), post(`${url}/join`, friends[1])],
    (lobby) => {
      expect(lobby.memberCount).toBe(lobby.members.length);
      if (lobby.status === 'active') expect(lobby.members.every((m) => m.status === 'ready')).toBe(true);
      else expect(lobby.members).toHaveLength(3);
    },
  ));

  it("C6. un joueur se rétracte pendant que l'autre se déclare prêt : pas de démarrage sans lui", () => race(
    () => lobbyOf([host, friends[0]], 'waiting', ['waiting', 'ready']),
    (url) => [post(`${url}/ready`, host), post(`${url}/unready`, friends[0])],
    (lobby, res) => {
      const withdrawn = res[1].statusCode === 200;
      expect(lobby.status).toBe(withdrawn ? 'waiting' : 'active');
      expect(lobby.members[1].status).toBe(withdrawn ? 'waiting' : 'ready');
    },
  ));

  it("C7. un joueur part pendant qu'un autre se déclare prêt : le bon membre est mis à jour", () => race(
    () => lobbyOf([host, friends[0], friends[1]], 'waiting', ['waiting', 'ready', 'waiting']),
    (url) => [post(`${url}/leave`, host), post(`${url}/ready`, friends[1])],
    (lobby) => {
      expect(ids(lobby)).toEqual([friends[0].id, friends[1].id]);
      expect(lobby.members.every((m) => m.status === 'ready')).toBe(true);
      expect(lobby).toMatchObject({ memberCount: 2, status: 'active' });
      expect(String(lobby.creatorId)).toBe(friends[0].id);
    },
  ));

  it("C8. l'hôte et le suivant partent ensemble : le rôle d'hôte va à un membre présent", () => race(
    () => lobbyOf([host, friends[0], friends[1]], 'waiting', 'waiting'),
    (url) => [post(`${url}/leave`, host), post(`${url}/leave`, friends[0])],
    (lobby) => {
      expect(ids(lobby)).toEqual([friends[1].id]);
      expect(lobby.memberCount).toBe(1);
      expect(String(lobby.creatorId)).toBe(friends[1].id);
    },
  ));

  it("C9. le dernier membre part pendant qu'un ami rejoint : salon supprimé ou salon valide", () => race(
    () => lobbyOf([host], 'waiting', 'waiting'),
    (url) => [post(`${url}/leave`, host), post(`${url}/join`, friends[0])],
    (lobby, res) => {
      if (res[1].statusCode !== 200) { expect(lobby).toBeNull(); return; }
      expect(ids(lobby)).toEqual([friends[0].id]);
      expect(lobby.memberCount).toBe(1);
      expect(String(lobby.creatorId)).toBe(friends[0].id);
    },
  ));

  it('C10. tous terminent ensemble : une seule clôture, un seul compteur par joueur', async () => {
    const team = [host, friends[0], friends[1]];
    await User.updateMany({}, { $set: { totalMultiSessions: 0 } });
    await race(
      () => lobbyOf(team, 'active', 'ready'),
      (url) => team.map((p) => post(`${url}/finish`, p)),
      (lobby, res) => {
        expect(lobby).toMatchObject({ status: 'completed', xpBonusPercent: 0.25 });
        expect(res.filter((r) => r.body.completed)).toHaveLength(1);
      },
    );
    const counts = await User.find({ _id: { $in: team.map((p) => p.id) } }).select('totalMultiSessions').lean();
    expect(counts.map((c) => c.totalMultiSessions)).toEqual([ROUNDS, ROUNDS, ROUNDS]);
  });

  it('C11. un joueur abandonne pendant que le dernier termine : le bonus suit le nombre de présents à la clôture', () => race(
    () => lobbyOf([host, friends[0], friends[1]], 'active', ['ready', 'finished', 'ready']),
    (url) => [post(`${url}/finish`, host), post(`${url}/leave`, friends[1])],
    (lobby) => {
      expect(lobby.status).toBe('completed');
      expect(lobby.members).toHaveLength(2);
      expect(lobby.memberCount).toBe(2);
      expect(lobby.xpBonusPercent).toBe(0.15);
    },
  ));

  it("C12. deux invitations du même ami : une seule est gardée", () => race(
    () => lobbyOf([host], 'waiting', 'waiting'),
    (url) => [1, 2, 3].map(() => post(`${url}/invite`, host, { friendId: friends[0].id })),
    (lobby) => expect(lobby.invitedUsers).toHaveLength(1),
  ));
});
