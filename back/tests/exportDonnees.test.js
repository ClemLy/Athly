'use strict';

// Export des données (#84) : le compte connecté, rien d'un autre compte, aucun secret.

const request  = require('supertest');
const mongoose = require('mongoose');
const jwt      = require('jsonwebtoken');
const app      = require('../app');
const config   = require('../config/env');
const User           = require('../models/User');
const Workout        = require('../models/Workout');
const ExerciseRecord = require('../models/ExerciseRecord');
const WeightHistory  = require('../models/WeightHistory');
const CloudItem      = require('../models/CloudItem');
const Friendship     = require('../models/Friendship');
const StreakGroup    = require('../models/StreakGroup');
const ActivityEvent  = require('../models/ActivityEvent');
const WorkoutLobby   = require('../models/WorkoutLobby');
const UserBlock      = require('../models/UserBlock');
const Report         = require('../models/Report');
const { EXPORTED_FIELDS, LEFT_OUT_FIELDS } = require('../services/export.service');

const viderTout = () => Promise.all(Object.values(mongoose.connection.models).map((m) => m.deleteMany({})));
const exporter = (id) => request(app).get('/api/users/me/export').set('Authorization', `Bearer ${jwt.sign({ id }, config.jwtSecret)}`);

// Chaque valeur qui vient d'un compte contient son prénom : une fuite se voit dans le texte.
async function compte(prenom, numero) {
  const user = await User.create({
    pseudo: prenom, discriminator: `000${numero}`, email: `${prenom}@test.fr`, password: `empreinte-secrete-${prenom}`, isVerified: true,
    verificationCode: `code-secret-${prenom}`, resetPasswordCode: `code-secret-${prenom}`, googleId: `google-secret-${prenom}`,
    pushToken: `jeton-secret-${prenom}`, referralCode: `ATH-${prenom}`, poids: 60 + numero, taille: 170,
  });
  const seance = await Workout.create({ user: user._id, name: `Séance ${prenom}`, status: 'finished', durationSeconds: 1800, exercises: [{ name: 'Squat', sets: [{ weight: 60, reps: 5 }] }] });
  await ExerciseRecord.create({ user: user._id, workout: seance._id, exerciceNom: `Squat ${prenom}`, series: [{ poids: 60, repetitions: 5 }] });
  await WeightHistory.create({ user: user._id, weight: 60 + numero });
  await CloudItem.create([
    { user: user._id, kind: 'logs', clientId: 'l1', data: { id: 'l1', name: `Historique ${prenom}` } },
    { user: user._id, kind: 'savedWorkouts', clientId: 's1', data: { id: 's1', name: `Modèle ${prenom}` } },
    { user: user._id, kind: 'savedWorkouts', clientId: 's2', data: null, deleted: true },
  ]);
  return user._id;
}

describe('Export des données du compte', () => {
  let alice;
  let bob;

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
  });
  beforeEach(async () => {
    await viderTout();
    [alice, bob] = [await compte('Alice', 1), await compte('Bob', 2)];
    // Alice et Bob sont liés partout où deux comptes peuvent l'être.
    await User.updateOne({ _id: alice }, { referredBy: bob });
    await Friendship.create({ requester: bob, recipient: alice, status: 'accepted' });
    const groupe = await StreakGroup.create({ name: 'Groupe de Bob', members: [alice, bob], currentStreak: 4, shakes: [{ from: bob, to: alice }] });
    await ActivityEvent.create([
      { group: groupe._id, actor: alice, type: 'pr_broken', message: 'Record.', reactions: [{ user: bob, emoji: 'bravo' }] },
      { group: groupe._id, actor: bob, type: 'pr_broken', message: 'Record de Bob.' },
    ]);
    await WorkoutLobby.create({ creatorId: bob, members: [{ user: bob }, { user: alice }], memberCount: 2, status: 'completed' });
    await UserBlock.create([{ blocker: alice, blocked: bob }, { blocker: bob, blocked: alice }]);
    await Report.create([
      { reporter: alice, reported: bob, reason: 'autre', text: 'Mon texte' },
      { reporter: bob, reported: alice, reason: 'triche', text: 'Texte de Bob' },
    ]);
  });
  afterAll(async () => {
    await viderTout();
    await mongoose.connection.close();
  });

  it('contient le profil, les séances, les poids, les records et les sauvegardes du compte', async () => {
    const res = await exporter(alice);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="athly-donnees-\d{4}-\d\d-\d\d\.json"$/);
    expect(res.body).toMatchObject({
      application: 'Athly',
      profil: { pseudo: 'Alice', email: 'alice@test.fr', poids: 61, connexionGoogle: true, notificationsActives: true, parraine: true },
      seances: [{ name: 'Séance Alice', exercises: [{ name: 'Squat', sets: [{ weight: 60, reps: 5 }] }] }],
      records: [{ exerciceNom: 'Squat Alice', series: [{ poids: 60, repetitions: 5 }] }],
      poids: [{ weight: 61 }],
      sauvegardes: { historique: [{ name: 'Historique Alice' }], seancesEnregistrees: [{ name: 'Modèle Alice' }] },
      social: {
        amities: [{ statut: 'accepted', demandeEnvoyeeParMoi: false }],
        groupe: { nombreDeMembres: 2, serie: 4 },
        activite: [{ message: 'Record.', nombreDeReactions: 1 }],
        seancesMulti: [{ statut: 'completed', nombreDeParticipants: 2 }],
        signalementsEnvoyes: [{ motif: 'autre', texte: 'Mon texte', statut: 'open' }],
      },
    });
    expect(res.body.sauvegardes.seancesEnregistrees).toHaveLength(1);
    expect(res.body.social.blocages).toHaveLength(1);
  });

  it("ne contient aucune donnée d'un autre compte, même lié", async () => {
    const texte = (await exporter(alice)).text;
    expect(texte).toMatch(/alice/i);
    expect(texte).not.toMatch(new RegExp(`bob|${bob}`, 'i'));
  });

  it('ne contient aucun secret', async () => {
    const texte = (await exporter(alice)).text;
    expect(texte).not.toMatch(/secret/);
    expect(JSON.stringify(Object.keys(JSON.parse(texte).profil))).not.toMatch(/password|code(Expires|Attempts)|googleId|pushToken|referredBy/i);
  });

  it("refuse sans connexion, et ignore l'identifiant d'un autre compte dans la requête", async () => {
    const sans = await request(app).get('/api/users/me/export');
    expect(sans.statusCode).toBe(401);
    expect(sans.text).not.toMatch(/alice|bob/i);

    const vise = await exporter(alice).query({ id: String(bob), userId: String(bob), user: String(bob) });
    expect(vise.body.profil.pseudo).toBe('Alice');
    expect(vise.text).not.toMatch(/bob/i);
  });

  it('chaque champ du compte est exporté ou écarté volontairement', () => {
    const champs = [...new Set(Object.keys(User.schema.paths).map((p) => p.split('.')[0]))].sort();
    expect([...EXPORTED_FIELDS, ...LEFT_OUT_FIELDS].sort()).toEqual(champs);
  });
});
