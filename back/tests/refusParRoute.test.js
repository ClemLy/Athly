'use strict';

const request  = require('supertest');
const mongoose = require('mongoose');
const jwt      = require('jsonwebtoken');
const app      = require('../app');
const config   = require('../config/env');
const User           = require('../models/User');
const Workout        = require('../models/Workout');
const ExerciseRecord = require('../models/ExerciseRecord');
const CloudItem      = require('../models/CloudItem');
const WeightHistory  = require('../models/WeightHistory');
const Friendship     = require('../models/Friendship');
const StreakGroup    = require('../models/StreakGroup');
const ActivityEvent  = require('../models/ActivityEvent');
const WorkoutLobby   = require('../models/WorkoutLobby');
const UserBlock      = require('../models/UserBlock');
const Report         = require('../models/Report');
const { protectedRoutes } = require('./helpers/protectedRoutes');

// #61 : un cas de refus par route protégée. Bob appelle chaque route en visant
// les données d'Alice, ou en réclamant un gain qu'il n'a pas. Après chaque appel :
//  - le code de réponse est celui attendu ;
//  - la réponse ne contient rien qui vienne d'Alice ;
//  - les documents d'Alice n'ont pas changé ;
//  - l'XP, les objets, les trophées et les titres de Bob n'ont pas changé.
// Une route ajoutée sans cas fait échouer le premier test.

const MODELS = [User, Workout, ExerciseRecord, CloudItem, WeightHistory, Friendship, StreakGroup, ActivityEvent, WorkoutLobby, UserBlock, Report];
const EXERCISE = 'Tractions lestées';
const SERIES = [{ poids: 10, repetitions: 5 }];
const PROGRESSION = 'xp level rank inventory streakGels unlockedCosmetics unlockedTitles equippedTitle achievements '
  + 'totalChestsOpened totalWorkoutMinutes totalSetsCompleted referredBy showcasedAchievements showcasedRecords equippedFrame';

// `params` et `body` reçoivent le contexte `c` (identifiants des documents d'Alice).
// `expected` : contenu exigé dans la réponse. `after` : contrôle supplémentaire.
const CASES = {
  'get /api/users/me': { status: 200, after: (c, res) => expect(res.body.user._id).toBe(c.bob) },
  'put /api/users/me': { body: { xp: 99999, level: 50 }, status: 400 },
  'put /api/users/me/frame': { body: { shapeId: 'dragonfang', colorId: 'none' }, status: 403 },
  'put /api/users/me/showcase': { body: { achievementIds: ['CHEST_1'] }, status: 200, expected: { showcasedAchievements: [] } },
  'put /api/users/me/records-showcase': { body: { exerciseNames: [EXERCISE] }, status: 200, expected: { showcasedRecords: [] } },
  'put /api/users/me/push-token': { body: (c) => ({ pushToken: 'jeton-de-bob', user: c.alice }), status: 400 },
  'post /api/users/me/complete-onboarding': { body: (c) => ({ user: c.alice }), status: 200 },
  'post /api/users/me/sync-xp': { body: (c) => ({ xp: 50000, user: c.alice }), status: 400 },
  'get /api/users/me/export': {
    query: { user: 'alice', userId: 'alice' }, status: 200, expected: { seances: [], records: [], poids: [], social: { amities: [], groupe: null } },
    after: (c, res) => expect(res.body.profil.email).toBe('bob-refus@test.fr'),
  },
  'delete /api/users/me/health': {
    body: (c) => ({ user: c.alice }), status: 200,
    after: async (c) => {
      expect((await User.findById(c.alice)).poids).toBe(61);
      expect(await WeightHistory.countDocuments({ user: c.alice })).toBe(1);
    },
  },
  'delete /api/users/delete-account': {
    body: (c) => ({ user: c.alice }), status: 200, deletesCaller: true,
    after: async (c) => {
      expect(await User.exists({ _id: c.bob })).toBeNull();
      expect(await User.exists({ _id: c.alice })).toBeTruthy();
    },
  },

  'post /api/workouts': { body: (c) => ({ titre: 'Séance', user: c.alice }), status: 400 },
  'get /api/workouts': { status: 200, expected: { count: 0, workouts: [] } },
  'get /api/workouts/:id': { params: (c) => ({ id: c.finished }), status: 404 },
  'delete /api/workouts/:id': { params: (c) => ({ id: c.finished }), status: 404 },
  'post /api/workouts/draft': { body: (c) => ({ name: 'Brouillon', user: c.alice }), status: 400 },
  'patch /api/workouts/:id/draft': { params: (c) => ({ id: c.draft }), body: { name: 'Pris par Bob' }, status: 404 },
  'post /api/workouts/:id/finalize': { params: (c) => ({ id: c.draft }), body: { durationSeconds: 3600 }, status: 404 },
  'post /api/workouts/:id/complete': { params: (c) => ({ id: c.draft }), status: 404 },

  'post /api/exercises': {
    body: (c) => ({ workout: c.finished, exerciceNom: 'Squat', series: SERIES }), status: 404,
    after: async (c) => expect(await ExerciseRecord.countDocuments({ user: c.bob })).toBe(0),
  },
  'get /api/exercises/leaderboard': { query: { exercise: EXERCISE }, status: 200, expected: { count: 0, leaderboard: [] } },
  'get /api/exercises/my-records': { status: 200, expected: { count: 0, records: [] } },
  'get /api/exercises/history/:name': { params: () => ({ name: EXERCISE }), status: 200, expected: { count: 0, history: [] } },
  'get /api/exercises/workout/:workoutId': { params: (c) => ({ workoutId: c.finished }), status: 200, expected: { count: 0, records: [] } },

  'post /api/friends/request': { body: (c) => ({ friendId: c.bob }), status: 422 },
  'put /api/friends/accept/:requestId': { params: (c) => ({ requestId: c.pending }), status: 403 },
  'put /api/friends/decline/:requestId': { params: (c) => ({ requestId: c.pending }), status: 403 },
  'delete /api/friends/request/:requestId': { params: (c) => ({ requestId: c.pending }), status: 403 },
  'delete /api/friends/:friendshipId': { params: (c) => ({ friendshipId: c.friendship }), status: 403 },
  'get /api/friends/list': { status: 200, expected: { count: 0, friends: [] } },
  'get /api/friends/pending': { status: 200, expected: { count: 0, requests: [], sentCount: 0, sent: [] } },
  'get /api/friends/search': { query: { q: 'Alice Refus' }, status: 400 },
  'get /api/friends/leaderboard': { status: 200, expected: { count: 1 } },
  'get /api/friends/profile/:friendId': { params: (c) => ({ friendId: c.alice }), status: 403 },

  'get /api/groups/my-group': { status: 200, expected: { group: null, invites: [] } },
  'post /api/groups/leave': { status: 404 },
  'post /api/groups/invite': { body: (c) => ({ friendIds: [c.alice] }), status: 403 },
  'put /api/groups/respond/:groupId': { params: (c) => ({ groupId: c.group }), body: { accept: true }, status: 403 },
  'post /api/groups/:groupId/shake/:memberId': { params: (c) => ({ groupId: c.group, memberId: c.alice }), status: 403 },
  'post /api/groups/:groupId/check-streak': { params: (c) => ({ groupId: c.group }), status: 403 },

  'post /api/inventory/chest/open': { status: 400 },
  'post /api/inventory/item/use': { body: { itemType: 'ENERGY_DRINK' }, status: 400 },
  'post /api/inventory/claim': { body: { itemType: 'FRAME_COLOR_BLOOD_SANG' }, status: 400 },

  'post /api/rewards/birthdate': { body: { birthdate: '1990-01-01' }, status: 403 },
  'post /api/rewards/birthday/check': { status: 200, expected: { isBirthday: true, rewarded: false } },
  'get /api/rewards/achievements': {
    status: 200,
    after: (c, res) => expect(res.body.achievements.find((a) => a.id === 'CHEST_1').unlocked).toBe(false),
  },
  'put /api/rewards/achievements/sync': { body: { ids: ['CHEST_1', 'FRIENDSHIP_LEVEL_5'] }, status: 200, expected: { added: 0, ignored: 2 } },
  'post /api/rewards/check': { status: 200, expected: { count: 0, newlyUnlocked: [] } },

  'post /api/referral/claim': { body: { referralCode: 'ATH-BOBBB' }, status: 400 },

  'get /api/activity/feed': { status: 200, expected: { events: [] } },
  'post /api/activity/:eventId/react': { params: (c) => ({ eventId: c.event }), body: { emoji: 'bravo' }, status: 404 },

  'get /api/weight/history': { status: 200, expected: { history: [] } },
  'post /api/weight': { body: (c) => ({ weight: 80, user: c.alice }), status: 400 },

  'post /api/lobby/create': {
    body: (c) => ({ creatorId: c.alice, members: [{ user: c.alice }], xpBonusPercent: 0.5 }), status: 201,
    expected: { lobby: { memberCount: 1, xpBonusPercent: 0 } },
    after: (c, res) => expect(res.body.lobby.creatorId).toBe(c.bob),
  },
  'get /api/lobby/invites': { status: 200, expected: { invites: [] } },
  'get /api/lobby/:id': { params: (c) => ({ id: c.lobby }), status: 403 },
  'post /api/lobby/:id/invite': { params: (c) => ({ id: c.lobby }), body: (c) => ({ friendId: c.carol }), status: 403 },
  'post /api/lobby/:id/join': { params: (c) => ({ id: c.lobby }), status: 403 },
  'post /api/lobby/:id/ready': { params: (c) => ({ id: c.lobby }), status: 403 },
  'post /api/lobby/:id/unready': { params: (c) => ({ id: c.lobby }), status: 403 },
  'post /api/lobby/:id/finish': { params: (c) => ({ id: c.activeLobby }), status: 403 },
  // Idempotentes : 200 sans effet pour un compte qui n'est ni membre ni invité.
  'post /api/lobby/:id/leave': { params: (c) => ({ id: c.lobby }), status: 200, expected: { lobby: null } },
  'post /api/lobby/:id/decline': { params: (c) => ({ id: c.lobby }), status: 200 },

  'get /api/profile/titles': {
    status: 200, expected: { equippedTitle: null },
    after: (c, res) => expect(res.body.titles.find((t) => t.id === 'SHAME_BURNING').unlocked).toBe(false),
  },
  'post /api/profile/equip-title': { body: { titleId: 'SHAME_BURNING' }, status: 403 },

  'get /api/moderation/blocks': { status: 200, expected: { count: 0, blocks: [] } },
  // Aucun lien entre les deux comptes : même réponse que pour un compte inexistant.
  'post /api/moderation/blocks': { body: (c) => ({ userId: c.alice }), status: 404 },
  'delete /api/moderation/blocks/:userId': {
    params: (c) => ({ userId: c.dave }), status: 200,
    after: async (c) => expect(await UserBlock.countDocuments({ blocker: c.alice, blocked: c.dave })).toBe(1),
  },
  'post /api/moderation/reports': { body: (c) => ({ userId: c.alice, reason: 'autre' }), status: 404 },

  'get /api/cloud/recovery': { status: 200, expected: { workouts: [] } },
  'get /api/cloud/:kind': { params: () => ({ kind: 'logs' }), status: 200, expected: { items: [] } },
  'post /api/cloud/:kind/sync': { params: () => ({ kind: 'savedWorkouts' }), body: { dels: ['sw-alice'] }, status: 200 },
};

const oid = () => new mongoose.Types.ObjectId();

async function seed() {
  const now = new Date();
  const base = { password: 'non-utilise', isVerified: true };
  const [alice, bob, carol, dave] = await User.insertMany([
    {
      ...base, pseudo: 'Alice Refus', discriminator: '1111', email: 'alice-refus@test.fr', referralCode: 'ATH-ALICE',
      xp: 5000, level: 12, poids: 61, pushToken: 'jeton-alice',
      inventory: [
        { itemType: 'CHEST_KEY', rarity: 'common', quantity: 1 },
        { itemType: 'ENERGY_DRINK', rarity: 'common', quantity: 1 },
        { itemType: 'FRAME_COLOR_BLOOD_SANG', rarity: 'unique', quantity: 1 },
      ],
      unlockedCosmetics: ['FRAME_SHAPE_DRAGONFANG'], unlockedTitles: ['SHAME_BURNING'], equippedTitle: 'SHAME_BURNING',
      achievements: [{ achievementId: 'CHEST_1' }],
    },
    {
      ...base, pseudo: 'Bob Refus', discriminator: '2222', email: 'bob-refus@test.fr', referralCode: 'ATH-BOBBB',
      xp: 4000, level: 11, xpFloor: 4000,
      birthdate: now, isBirthdateSet: true, lastBirthdayRewardedYear: now.getUTCFullYear(),
      achievements: [{ achievementId: 'BIRTHDAY_SET' }, { achievementId: 'BIRTHDAY_CELEBRATED' }],
    },
    { ...base, pseudo: 'Carol Refus', discriminator: '3333', email: 'carol-refus@test.fr', referralCode: 'ATH-CAROL' },
    { ...base, pseudo: 'Dave Refus', discriminator: '4444', email: 'dave-refus@test.fr', referralCode: 'ATH-DAVEE' },
  ]);
  const [finished, draft] = await Workout.insertMany([
    { user: alice._id, name: 'Séance Alice', status: 'finished', durationSeconds: 3600, completedAt: now },
    { user: alice._id, name: 'Brouillon Alice', status: 'draft' },
  ]);
  await ExerciseRecord.create({ user: alice._id, workout: finished._id, exerciceNom: EXERCISE, series: SERIES });
  await CloudItem.insertMany([
    { user: alice._id, kind: 'logs', clientId: 'log-alice', data: { id: 'log-alice', xpEarned: 100 } },
    { user: alice._id, kind: 'savedWorkouts', clientId: 'sw-alice', data: { id: 'sw-alice', name: 'Modèle Alice' } },
  ]);
  await WeightHistory.create({ user: alice._id, weight: 61 });
  const friendship = await Friendship.create({ requester: alice._id, recipient: carol._id, status: 'accepted' });
  const pending = await Friendship.create({ requester: dave._id, recipient: alice._id });
  const group = await StreakGroup.create({ name: 'Groupe Alice', members: [alice._id, carol._id], pendingInvites: [dave._id], currentStreak: 3 });
  const event = await ActivityEvent.create({ group: group._id, actor: alice._id, type: 'pr_broken', message: 'Record Alice' });
  const lobby = await WorkoutLobby.create({
    creatorId: alice._id, members: [{ user: alice._id }], memberCount: 1, invitedUsers: [{ user: carol._id, by: alice._id }],
  });
  const activeLobby = await WorkoutLobby.create({
    creatorId: alice._id, status: 'active', memberCount: 2,
    members: [{ user: alice._id, status: 'finished' }, { user: carol._id, status: 'ready' }],
  });
  await UserBlock.create({ blocker: alice._id, blocked: dave._id });
  await Report.create({ reporter: alice._id, reported: dave._id, reason: 'autre', text: 'Texte Alice' });
  const docs = { alice, bob, carol, dave, finished, draft, friendship, pending, group, event, lobby, activeLobby };
  return Object.fromEntries(Object.entries(docs).map(([name, doc]) => [name, doc._id.toString()]));
}

const sign = (id) => jwt.sign({ id }, config.jwtSecret, { expiresIn: '5m' });
const resolve = (value, c) => (typeof value === 'function' ? value(c) : value);
const plain = (value) => JSON.parse(JSON.stringify(value, (key, v) => (key === 'updatedAt' ? undefined : v)));

describe('Refus entre comptes, route par route (#61)', () => {
  let c;
  let seededIds;

  // Tout ce qui existait avant l'appel, sauf le compte de Bob.
  const snapshotOthers = async () => plain(await Promise.all(
    MODELS.map((Model, i) => Model.find({ _id: { $in: seededIds[i].filter((id) => id !== c.bob) } }).sort({ _id: 1 }).lean()),
  ));
  const progression = async () => plain(await User.findById(c.bob).select(PROGRESSION).lean());

  const call = (route, spec) => {
    const [method, template] = route.split(' ');
    const params = resolve(spec.params, c) || {};
    const url = template.replace(/:(\w+)/g, (_, name) => encodeURIComponent(params[name]));
    const req = request(app)[method](url).set('Authorization', `Bearer ${sign(c.bob)}`).query(spec.query || {});
    return method === 'get' ? req : req.send(resolve(spec.body, c) || {});
  };

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
  });

  beforeEach(async () => {
    await Promise.all(MODELS.map((Model) => Model.deleteMany({})));
    c = await seed();
    seededIds = await Promise.all(MODELS.map(async (Model) => (await Model.find().select('_id').lean()).map((d) => d._id.toString())));
  });

  afterAll(async () => {
    await Promise.all(MODELS.map((Model) => Model.deleteMany({})));
    await mongoose.connection.close();
  });

  it('chaque route protégée a un cas de refus, et chaque cas vise une route existante', () => {
    const routes = protectedRoutes().map(([method, route]) => `${method} ${route}`);
    expect(Object.keys(CASES).sort()).toEqual(routes.sort());
  });

  it.each(Object.keys(CASES))('%s', async (route) => {
    const spec = CASES[route];
    const othersBefore = await snapshotOthers();
    const gainsBefore = await progression();

    const res = await call(route, spec);

    expect(res.statusCode).toBe(spec.status);
    if (spec.expected) expect(res.body).toMatchObject(spec.expected);
    expect(JSON.stringify(res.body)).not.toMatch(new RegExp(`${c.alice}|alice`, 'i'));
    expect(await snapshotOthers()).toEqual(othersBefore);
    if (!spec.deletesCaller) expect(await progression()).toEqual(gainsBefore);
    if (spec.after) await spec.after(c, res);
  });

  describe('champs imposés par le serveur', () => {
    it('une demande d\'ami part toujours du compte connecté et reste en attente', async () => {
      const res = await request(app).post('/api/friends/request').set('Authorization', `Bearer ${sign(c.bob)}`)
        .send({ friendId: c.alice, requester: c.carol, status: 'accepted', friendshipLevel: 5 });
      expect(res.statusCode).toBe(201);
      const created = await Friendship.findOne({ recipient: c.alice, requester: c.bob }).lean();
      expect(created).toMatchObject({ status: 'pending', friendshipLevel: 1 });
    });

    it('une performance ne s\'enregistre pas sur une séance inexistante (404)', async () => {
      const res = await request(app).post('/api/exercises').set('Authorization', `Bearer ${sign(c.bob)}`)
        .send({ workout: oid().toString(), exerciceNom: 'Squat', series: SERIES });
      expect(res.statusCode).toBe(404);
      expect(await ExerciseRecord.countDocuments({ user: c.bob })).toBe(0);
    });
  });

  it('le profil vu par un ami ne contient ni e-mail, ni poids, ni jeton, ni inventaire', async () => {
    const res = await request(app).get(`/api/friends/profile/${c.alice}`).set('Authorization', `Bearer ${sign(c.carol)}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.profile.user.pseudo).toBe('Alice Refus');
    for (const field of ['email', 'poids', 'pushToken', 'inventory', 'password', 'birthdate', 'referralCode']) {
      expect(res.body.profile.user).not.toHaveProperty(field);
    }
  });
});
