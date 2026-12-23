'use strict';

// Purge des données en fin de conservation (#70).

const { execFile } = require('child_process');
const path     = require('path');
const mongoose = require('mongoose');
const User           = require('../models/User');
const Workout        = require('../models/Workout');
const ExerciseRecord = require('../models/ExerciseRecord');
const WeightHistory  = require('../models/WeightHistory');
const CloudItem      = require('../models/CloudItem');
const ActivityEvent  = require('../models/ActivityEvent');
const StreakGroup    = require('../models/StreakGroup');
const WorkoutLobby   = require('../models/WorkoutLobby');
const Friendship     = require('../models/Friendship');
const Report         = require('../models/Report');
const { purge, schedulePurge } = require('../services/purge.service');

const NOW = new Date();
const ago = (days) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);
const oid = () => new mongoose.Types.ObjectId();
const RIEN = { accounts: 0, events: 0, shakes: 0, lobbies: 0, reports: 0 };

let n = 0;
// Écrit sans passer par Mongoose, qui fixerait lui-même les dates.
async function compte(champs = {}) {
  n += 1;
  const _id = oid();
  await User.collection.insertOne({
    _id, email: `purge${n}@athly.fr`, pseudo: `Purge${n}`, password: 'x', isVerified: false, createdAt: ago(60), ...champs,
  });
  return _id;
}
const existe = async (_id) => Boolean(await User.exists({ _id }));
const viderTout = () => Promise.all(Object.values(mongoose.connection.models).map((m) => m.deleteMany({})));

describe('Purge des données', () => {
  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
  });
  beforeEach(viderTout);
  afterAll(async () => {
    await viderTout();
    await mongoose.connection.close();
  });

  describe('comptes jamais confirmés', () => {
    it('supprime un compte de plus de 30 jours et ses liens, garde un compte plus récent', async () => {
      const ancien = await compte();
      const recent = await compte({ createdAt: ago(29) });
      await Friendship.create({ requester: ancien, recipient: recent });

      expect(await purge({ apply: true, now: NOW })).toEqual({ ...RIEN, accounts: 1 });
      expect(await existe(ancien)).toBe(false);
      expect(await existe(recent)).toBe(true);
      expect(await Friendship.countDocuments()).toBe(0);
    });

    it('ne supprime jamais un compte confirmé', async () => {
      const id = await compte({ isVerified: true, createdAt: ago(3000) });
      expect(await purge({ apply: true, now: NOW })).toEqual(RIEN);
      expect(await existe(id)).toBe(true);
    });

    it.each([
      ['une séance', (user) => Workout.create({ user, name: 'Séance' })],
      ['une sauvegarde', (user) => CloudItem.create({ user, kind: 'logs', clientId: 'a', data: {} })],
      ['une performance', (user) => ExerciseRecord.create({ user, workout: oid(), exerciceNom: 'Squat', series: [{ poids: 60, repetitions: 5 }] })],
      ['une pesée', (user) => WeightHistory.create({ user, weight: 70 })],
    ])('ne supprime jamais un compte avec %s', async (_nom, creer) => {
      const id = await compte({ createdAt: ago(3000) });
      await creer(id);
      expect(await purge({ apply: true, now: NOW })).toEqual(RIEN);
      expect(await existe(id)).toBe(true);
    });

    it("garde un ancien compte sans l'indication de confirmation, et un compte qui vient de demander un code", async () => {
      const id = await compte({ createdAt: ago(3000) });
      await User.collection.updateOne({ _id: id }, { $unset: { isVerified: 1 } });
      const enCours = await compte({ lastCodeSentAt: ago(2) });
      expect(await purge({ apply: true, now: NOW })).toEqual(RIEN);
      expect(await existe(id)).toBe(true);
      expect(await existe(enCours)).toBe(true);
    });
  });

  async function donneesSociales() {
    const [a, b] = [oid(), oid()];
    const evenement = (jours) => ({ group: oid(), actor: a, type: 'pr_broken', message: 'Record.', createdAt: ago(jours) });
    await ActivityEvent.collection.insertMany([evenement(91), evenement(89)]);
    await StreakGroup.create({ members: [a, b], shakes: [{ from: a, to: b, date: ago(31) }, { from: b, to: a, date: ago(29) }] });
    const salon = (status, jours) => ({ creatorId: a, members: [{ user: a, status: 'waiting' }], memberCount: 1, status, updatedAt: ago(jours) });
    const signalement = (status, jours) => ({ reporter: a, reported: oid(), reason: 'autre', status, handledAt: jours ? ago(jours) : null, createdAt: ago(900) });
    await Report.collection.insertMany([signalement('handled', 184), signalement('handled', 182), signalement('open')]);
    await WorkoutLobby.collection.insertMany([salon('waiting', 8), salon('active', 8), salon('waiting', 6), salon('completed', 900)]);
  }

  it('purge le flux, les secousses, les séances Multi abandonnées et les signalements traités selon leur durée', async () => {
    await donneesSociales();
    expect(await purge({ apply: true, now: NOW })).toEqual({ accounts: 0, events: 1, shakes: 1, lobbies: 2, reports: 1 });
    expect(await ActivityEvent.countDocuments()).toBe(1);
    expect((await StreakGroup.findOne()).shakes).toHaveLength(1);
    expect((await Report.find().sort('status')).map((r) => r.status)).toEqual(['handled', 'open']);
    expect((await WorkoutLobby.find().sort('status')).map((l) => l.status)).toEqual(['completed', 'waiting']);
    expect(await purge({ apply: true, now: NOW })).toEqual(RIEN);
  });

  it("simule par défaut : mêmes nombres, rien n'est supprimé", async () => {
    await compte();
    await donneesSociales();
    const photo = async () => JSON.stringify(await Promise.all(
      Object.values(mongoose.connection.models).map((m) => m.collection.find({}).toArray()),
    ));
    const avant = await photo();
    const simulation = await purge({ now: NOW });
    expect(await photo()).toBe(avant);
    expect(await purge({ apply: true, now: NOW })).toEqual(simulation);
  });

  it('ne se lance pas seule sans PURGE_AUTO=true', () => {
    expect(schedulePurge({})).toBeNull();
    expect(schedulePurge({ PURGE_AUTO: 'false' })).toBeNull();
  });

  describe('script', () => {
    const lancer = (args, env) => new Promise((resolve) => {
      execFile(process.execPath, [path.join(__dirname, '../scripts/purger-donnees.js'), ...args], {
        env: { PATH: process.env.PATH, ...env },
      }, (err, stdout, stderr) => resolve({ code: err ? err.code : 0, stdout, stderr }));
    });
    const cible = () => ({ MONGO_URI_PURGE: process.env.MONGO_URI, BASE_CIBLE: mongoose.connection.name });

    it("simule sans option, supprime avec --appliquer, et n'affiche que des nombres", async () => {
      const id = await compte();
      const simulation = await lancer([], cible());
      expect(simulation).toEqual({
        code: 0, stderr: '',
        stdout: '[purge] simulation : comptes non confirmés 1, événements 0, secousses 0, séances Multi abandonnées 0, signalements traités 0\n',
      });
      expect(await existe(id)).toBe(true);

      const appliquee = await lancer(['--appliquer'], cible());
      expect(appliquee.stdout).toBe('[purge] appliquée : comptes non confirmés 1, événements 0, secousses 0, séances Multi abandonnées 0, signalements traités 0\n');
      expect(await existe(id)).toBe(false);
    });

    it('refuse une autre base que BASE_CIBLE et une option inconnue', async () => {
      const id = await compte();
      expect((await lancer(['--appliquer'], { ...cible(), BASE_CIBLE: 'autre' })).code).toBe(1);
      expect((await lancer(['--apply'], cible())).code).toBe(1);
      expect((await lancer(['--appliquer'], { BASE_CIBLE: 'autre' })).code).toBe(1);
      expect(await existe(id)).toBe(true);
    });
  });
});
