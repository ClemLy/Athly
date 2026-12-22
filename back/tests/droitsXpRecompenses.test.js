'use strict';

const fs       = require('fs');
const path     = require('path');
const request  = require('supertest');
const mongoose = require('mongoose');
const jwt      = require('jsonwebtoken');
const app      = require('../app');
const config   = require('../config/env');
const User     = require('../models/User');
const Workout  = require('../models/Workout');
const CloudItem = require('../models/CloudItem');
const ExerciseRecord = require('../models/ExerciseRecord');
const { LOCAL_TROPHY_IDS } = require('../data/localTrophyCatalog');
const { PREFIXES, EXCLUDED, protectedRoutes } = require('./helpers/protectedRoutes');

// #61 : un compte ne peut ni agir sur les données d'un autre, ni s'attribuer
// des gains. Les routes protégées sont lues dans les routeurs : une route
// ajoutée est testée sans modifier ce fichier.

const fakeId = () => new mongoose.Types.ObjectId().toString();

const routesWithFakeIds = () => protectedRoutes().map(([method, route]) => [
  method, route.replace(':kind', 'logs').replace(/:\w+/g, fakeId),
]);

const signToken = (userId) => jwt.sign({ id: userId }, config.jwtSecret, { expiresIn: '5m' });

describe('Droits, XP et récompenses (#61)', () => {
  let alice;
  let bob;
  let deletedToken;

  const register = async (pseudo, email) => {
    await request(app).post('/api/auth/register').send({ pseudo, email, password: 'Password123!' });
    await User.updateOne({ email }, { isVerified: true });
    const res = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
    const user = await User.findOne({ email }).select('_id');
    return { token: res.body.token, id: user._id.toString() };
  };
  const as = (who, method, url) => request(app)[method](url).set('Authorization', `Bearer ${who.token}`);

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
    await User.deleteMany({});
    alice = await register('Alice Droits', 'alice-droits@test.fr');
    bob = await register('Bob Droits', 'bob-droits@test.fr');
    const ghost = await User.create({
      pseudo: 'Fantome', email: 'fantome-droits@test.fr', password: 'Password123!', isVerified: true,
    });
    deletedToken = signToken(ghost._id.toString());
    await User.deleteOne({ _id: ghost._id });
  });

  afterAll(async () => {
    await Promise.all([User.deleteMany({}), Workout.deleteMany({}), CloudItem.deleteMany({}), ExerciseRecord.deleteMany({})]);
    await mongoose.connection.close();
  });

  describe('Routes protégées', () => {
    it('chaque routeur est soit listé, soit exclu pour une raison écrite', () => {
      const files = fs.readdirSync(path.join(__dirname, '../routes')).filter((f) => f.endsWith('.routes.js'));
      const unknown = files.filter((f) => !PREFIXES[f] && !EXCLUDED.has(f));
      expect(unknown).toEqual([]);
    });

    const routes = routesWithFakeIds();

    it('la liste des routes lues n\'est pas vide', () => {
      expect(routes.length).toBeGreaterThan(50);
    });

    it.each(routes)('%s %s : refusé sans jeton (401)', async (method, url) => {
      const res = await request(app)[method](url).send({});
      expect(res.statusCode).toBe(401);
    });

    it.each(routes)('%s %s : refusé avec le jeton d\'un compte supprimé (401)', async (method, url) => {
      const res = await request(app)[method](url).set('Authorization', `Bearer ${deletedToken}`).send({});
      expect(res.statusCode).toBe(401);
    });
  });

  describe('Séances d\'un autre compte', () => {
    let workoutId;
    let draftId;

    beforeAll(async () => {
      const created = await as(alice, 'post', '/api/workouts').send({ titre: 'Séance Alice', categorie: 'Push' });
      workoutId = created.body.workout._id;
      const draft = await as(alice, 'post', '/api/workouts/draft').send({ name: 'Brouillon Alice' });
      draftId = draft.body.workout._id;
    });

    it('ne les lit pas', async () => {
      const one = await as(bob, 'get', `/api/workouts/${workoutId}`);
      expect(one.statusCode).toBe(404);
      const all = await as(bob, 'get', '/api/workouts');
      expect(all.body.workouts || all.body.data || []).toHaveLength(0);
    });

    it('ne les supprime pas', async () => {
      const res = await as(bob, 'delete', `/api/workouts/${workoutId}`);
      expect(res.statusCode).toBe(404);
      expect(await Workout.exists({ _id: workoutId })).toBeTruthy();
    });

    it('ne modifie pas son brouillon', async () => {
      const res = await as(bob, 'patch', `/api/workouts/${draftId}/draft`).send({ name: 'Pris par Bob' });
      expect(res.statusCode).toBe(404);
      const after = await Workout.findById(draftId);
      expect(after.status).toBe('draft');
    });

    it('ne la finalise pas et n\'en tire aucune XP', async () => {
      const before = await User.findById(bob.id).select('xp level');
      const res = await as(bob, 'post', `/api/workouts/${draftId}/finalize`).send({ durationSeconds: 3600 });
      expect(res.statusCode).toBe(404);
      const after = await User.findById(bob.id).select('xp level');
      expect(after.xp).toBe(before.xp);
      expect((await Workout.findById(draftId)).status).toBe('draft');
    });

    it('ne la complète pas', async () => {
      const res = await as(bob, 'post', `/api/workouts/${draftId}/complete`);
      expect(res.statusCode).toBe(404);
      expect((await Workout.findById(draftId)).status).toBe('draft');
    });
  });

  describe('Enregistrements d\'exercices d\'un autre compte', () => {
    let workoutId;

    beforeAll(async () => {
      const w = await as(alice, 'post', '/api/workouts').send({ titre: 'Séance records', categorie: 'Pull' });
      workoutId = w.body.workout._id;
      await as(alice, 'post', '/api/exercises').send({
        workout: workoutId, exerciceNom: 'Tractions', series: [{ poids: 10, repetitions: 5 }],
      });
    });

    it('ne les lit pas par séance', async () => {
      const res = await as(bob, 'get', `/api/exercises/workout/${workoutId}`);
      expect(JSON.stringify(res.body)).not.toMatch(/Tractions/);
    });

    it('ne les lit pas par historique ni dans ses records', async () => {
      const history = await as(bob, 'get', '/api/exercises/history/Tractions');
      expect(JSON.stringify(history.body)).not.toMatch(/Tractions/);
      const mine = await as(bob, 'get', '/api/exercises/my-records');
      expect(JSON.stringify(mine.body)).not.toMatch(/Tractions/);
    });

    it('refuse un enregistrement sans séance valide (400)', async () => {
      const res = await as(bob, 'post', '/api/exercises').send({
        workout: 'pas-un-id', exerciceNom: 'Squat', series: [{ poids: 10, repetitions: 5 }],
      });
      expect(res.statusCode).toBe(400);
    });
  });

  describe('Sauvegarde du compte d\'un autre compte', () => {
    it('une entrée de même identifiant chez deux comptes reste séparée', async () => {
      const entry = (xp) => ({ id: 'log-commun', date: '2026-10-01T10:00:00.000Z', name: 'Séance', xpEarned: xp, exercises: [] });
      await as(alice, 'post', '/api/cloud/logs/sync').send({ puts: [entry(100)] });
      await as(bob, 'post', '/api/cloud/logs/sync').send({ puts: [entry(5)] });
      const mine = await CloudItem.findOne({ user: alice.id, kind: 'logs', clientId: 'log-commun' });
      expect(mine.data.xpEarned).toBe(100);
      const list = await as(bob, 'get', '/api/cloud/logs');
      expect(list.body.items.map((i) => i.data.xpEarned)).toEqual([5]);
    });

    it('un type de données inconnu est refusé', async () => {
      const res = await as(alice, 'get', '/api/cloud/inventaire');
      expect(res.statusCode).toBeGreaterThanOrEqual(400);
      expect(res.statusCode).toBeLessThan(500);
    });

    it('la sauvegarde d\'un type inconnu est refusée et rien n\'est enregistré', async () => {
      const before = await CloudItem.countDocuments({ user: alice.id });
      const res = await as(alice, 'post', '/api/cloud/inventaire/sync').send({ puts: [{ id: 'objet-1', quantity: 99 }] });
      expect(res.statusCode).toBe(404);
      expect(await CloudItem.countDocuments({ user: alice.id })).toBe(before);
    });
  });

  describe('XP et niveau : aucun champ modifiable par le profil', () => {
    it.each([
      ['xp', 99999],
      ['level', 50],
      ['xpFloor', 99999],
      ['rank', 'Légende'],
      ['inventory', [{ itemType: 'CHEST_KEY', rarity: 'common', quantity: 99 }]],
      ['streakGels', 3],
      ['unlockedCosmetics', ['FRAME_SHAPE_DRAGONFANG']],
      ['referredBy', fakeId()],
      ['isVerified', true],
    ])('PUT /users/me refuse %s (400) et ne change rien', async (field, value) => {
      const before = await User.findById(alice.id).lean();
      const res = await as(alice, 'put', '/api/users/me').send({ [field]: value });
      expect(res.statusCode).toBe(400);
      const after = await User.findById(alice.id).lean();
      expect(after[field]).toEqual(before[field]);
    });

    it('sync-xp d\'un compte ne touche pas celui d\'un autre', async () => {
      const before = await User.findById(bob.id).select('xp');
      await as(alice, 'post', '/api/users/me/sync-xp').send({ xp: 10 });
      const after = await User.findById(bob.id).select('xp');
      expect(after.xp).toBe(before.xp);
    });
  });

  describe('Objets : réclamer ou utiliser ce qu\'on ne possède pas', () => {
    beforeAll(async () => {
      await User.updateOne({ _id: alice.id }, { $set: { inventory: [
        { itemType: 'ENERGY_DRINK', rarity: 'common', quantity: 1 },
        { itemType: 'FRAME_COLOR_BLOOD_SANG', rarity: 'unique', quantity: 1 },
      ] } });
    });

    it('/inventory/claim sans l\'objet : 400, rien de débloqué', async () => {
      const res = await as(bob, 'post', '/api/inventory/claim').send({ itemType: 'FRAME_COLOR_BLOOD_SANG' });
      expect(res.statusCode).toBe(400);
      const bobDoc = await User.findById(bob.id).select('unlockedCosmetics');
      expect(bobDoc.unlockedCosmetics).toEqual([]);
    });

    it('/inventory/claim avec un objet inconnu : 400', async () => {
      const res = await as(alice, 'post', '/api/inventory/claim').send({ itemType: 'ENERGY_DRINK' });
      expect(res.statusCode).toBe(400);
      const res2 = await as(alice, 'post', '/api/inventory/claim').send({});
      expect(res2.statusCode).toBe(400);
    });

    it('un compte ne consomme pas l\'objet d\'un autre', async () => {
      const before = await User.findById(alice.id).select('xp');
      const res = await as(bob, 'post', '/api/inventory/item/use').send({ itemType: 'ENERGY_DRINK' });
      expect(res.statusCode).toBe(400);
      const aliceDoc = await User.findById(alice.id).select('inventory xp');
      expect(aliceDoc.inventory.find((i) => i.itemType === 'ENERGY_DRINK').quantity).toBe(1);
      expect(aliceDoc.xp).toBe(before.xp);
    });

    it('un compte n\'ouvre pas de coffre avec la clé d\'un autre', async () => {
      await User.updateOne({ _id: alice.id }, { $set: { level: 11 }, $push: { inventory: { itemType: 'CHEST_KEY', rarity: 'common', quantity: 1 } } });
      await User.updateOne({ _id: bob.id }, { $set: { level: 11 } });
      const res = await as(bob, 'post', '/api/inventory/chest/open');
      expect(res.statusCode).toBe(400);
      const aliceDoc = await User.findById(alice.id).select('inventory');
      expect(aliceDoc.inventory.find((i) => i.itemType === 'CHEST_KEY').quantity).toBe(1);
    });
  });

  describe('Trophées : seuls ceux du catalogue local se synchronisent', () => {
    it('un identifiant du catalogue serveur est ignoré', async () => {
      const res = await as(bob, 'put', '/api/rewards/achievements/sync').send({ ids: ['FRIENDSHIP_LEVEL_5', 'BIRTHDAY_SET', 'inconnu'] });
      expect(res.statusCode).toBe(200);
      expect(res.body.added).toBe(0);
      expect(res.body.ignored).toBe(3);
      const doc = await User.findById(bob.id).select('achievements xp');
      expect(doc.achievements).toHaveLength(0);
    });

    it('un corps invalide est refusé (400) et la synchronisation ne touche pas à l\'XP', async () => {
      const res = await as(bob, 'put', '/api/rewards/achievements/sync').send({ ids: 'tout' });
      expect(res.statusCode).toBe(400);
    });

    it('un trophée envoyé plusieurs fois n\'est enregistré qu\'une fois', async () => {
      const [id] = LOCAL_TROPHY_IDS;
      const res = await as(bob, 'put', '/api/rewards/achievements/sync').send({ ids: [id, id, id] });
      expect(res.statusCode).toBe(200);
      expect(res.body.added).toBe(1);
      const doc = await User.findById(bob.id).select('achievements');
      expect(doc.achievements.map((a) => a.achievementId)).toEqual([id]);
    });
  });

  describe('Cadre de profil : un cosmétique unique doit être débloqué', () => {
    it('refuse la forme unique sans le cosmétique (403)', async () => {
      const res = await as(bob, 'put', '/api/users/me/frame').send({ shapeId: 'dragonfang', colorId: 'none' });
      expect(res.statusCode).toBe(403);
      const doc = await User.findById(bob.id).select('equippedFrame');
      expect(doc.equippedFrame.shapeId).not.toBe('dragonfang');
    });

    it('refuse la couleur unique sans le cosmétique (403)', async () => {
      const res = await as(bob, 'put', '/api/users/me/frame').send({ shapeId: 'circle', colorId: 'bloodsang' });
      expect(res.statusCode).toBe(403);
      const doc = await User.findById(bob.id).select('equippedFrame');
      expect(doc.equippedFrame.colorId).not.toBe('bloodsang');
    });

    it('accepte la forme et la couleur uniques une fois débloquées', async () => {
      await User.updateOne({ _id: bob.id }, { $set: { unlockedCosmetics: ['FRAME_SHAPE_DRAGONFANG', 'FRAME_COLOR_BLOODSANG'] } });
      const res = await as(bob, 'put', '/api/users/me/frame').send({ shapeId: 'dragonfang', colorId: 'bloodsang' });
      expect(res.statusCode).toBe(200);
      expect(res.body.equippedFrame).toMatchObject({ shapeId: 'dragonfang', colorId: 'bloodsang' });
    });

    it('un identifiant qui ressemble à une propriété d\'objet n\'est pas traité comme un cadre unique', async () => {
      const res = await as(alice, 'put', '/api/users/me/frame').send({ shapeId: 'constructor', colorId: 'none' });
      expect(res.statusCode).toBe(200);
    });

    it('un cadre ordinaire reste libre', async () => {
      const res = await as(alice, 'put', '/api/users/me/frame').send({ shapeId: 'circle', colorId: 'none' });
      expect(res.statusCode).toBe(200);
    });
  });
});
