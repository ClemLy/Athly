'use strict';

const fs       = require('fs');
const os       = require('os');
const path     = require('path');
const crypto   = require('crypto');
const { spawnSync } = require('child_process');
const mongoose = require('mongoose');

// Migration des comptes existants (#61), exécutée avec mongosh sur la base en mémoire des tests.
// Sans mongosh sur la machine, la suite est ignorée.
const SCRIPT = path.join(__dirname, '../scripts/mongo/migrer-parrainage.js');
const mongosh = spawnSync('mongosh', ['--version'], { encoding: 'utf8' });
const describeSiMongosh = mongosh.status === 0 ? describe : describe.skip;

const BASE = 'athly_essai';
const oid = () => new mongoose.Types.ObjectId();

describeSiMongosh('Migration du parrainage (#61)', () => {
  let users;
  let uri;
  let dossier;

  const lancer = (env = {}) => spawnSync('mongosh', ['--nodb', '--quiet', '--file', SCRIPT], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, HOME: process.env.HOME, MONGO_URI_CONTROLE: uri, BASE_CIBLE: BASE, SAUVEGARDE_DIR: dossier, ...env },
  });

  const fausseArchive = () => {
    const d = new Date();
    const jour = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    const archive = path.join(dossier, `athly-${jour}-1200.gz`);
    fs.writeFileSync(archive, 'archive d\'essai');
    const empreinte = crypto.createHash('sha256').update(fs.readFileSync(archive)).digest('hex');
    fs.writeFileSync(`${archive}.sha256`, `${empreinte}  ${path.basename(archive)}\n`);
  };

  const filleul = (parrain, extra = {}) => ({ _id: oid(), email: `${oid()}@exemple.test`, referredBy: parrain, ...extra });

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
    users = mongoose.connection.client.db(BASE).collection('users');
    uri = process.env.MONGO_URI.replace(/\/[^/?]*(\?|$)/, `/${BASE}$1`);
    dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'athly-migration-'));
  });
  afterAll(async () => {
    await mongoose.connection.client.db(BASE).dropDatabase();
    fs.rmSync(dossier, { recursive: true, force: true });
    await mongoose.connection.close();
  });
  beforeEach(async () => {
    await users.deleteMany({});
    for (const f of fs.readdirSync(dossier)) fs.rmSync(path.join(dossier, f));
  });

  it('refuse sans URI, et une base interdite', () => {
    expect(lancer({ MONGO_URI_CONTROLE: '' }).status).not.toBe(0);
    expect(lancer({ BASE_CIBLE: 'athly' }).status).not.toBe(0);
    expect(lancer({ BASE_CIBLE: 'test' }).status).not.toBe(0);
  });

  it('simulation : n\'écrit rien et n\'affiche aucune adresse', async () => {
    const parrain = { _id: oid(), email: 'parrain@exemple.test' };
    await users.insertMany([parrain, filleul(parrain._id), filleul(parrain._id)]);
    const avant = await users.find({}).toArray();

    const r = lancer();
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('dry-run');
    expect(r.stdout).toContain('filleuls à marquer comme traités : 2');
    expect(r.stdout).not.toMatch(/exemple\.test|mongodb:\/\//);
    expect(await users.find({}).toArray()).toEqual(avant);
  });

  it('application : marque les filleuls et règle le compteur, sans dépasser la limite', async () => {
    const petit = { _id: oid() };
    const grand = { _id: oid(), referralRewardsGiven: 3 };
    const sansParrain = oid();
    await users.insertMany([
      petit, grand,
      filleul(petit._id), filleul(petit._id),
      ...Array.from({ length: 12 }, () => filleul(grand._id)),
      filleul(sansParrain),
    ]);
    fausseArchive();

    const r = lancer({ APPLIQUER: 'oui' });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('filleuls marqués : 15');

    expect((await users.findOne({ _id: petit._id })).referralRewardsGiven).toBe(2);
    expect((await users.findOne({ _id: grand._id })).referralRewardsGiven).toBe(10);
    expect(await users.countDocuments({ referredBy: { $ne: null }, referrerRewardSettled: { $ne: true } })).toBe(0);
  });

  it('les filleuls factices de l\'outil de test sont marqués mais ne comptent pas', async () => {
    const parrain = { _id: oid() };
    await users.insertMany([
      parrain, filleul(parrain._id),
      filleul(parrain._id, { email: `mock-referral-${parrain._id}-1700000000000@athly.dev` }),
    ]);
    fausseArchive();
    expect(lancer({ APPLIQUER: 'oui' }).status).toBe(0);
    expect((await users.findOne({ _id: parrain._id })).referralRewardsGiven).toBe(1);
    expect(await users.countDocuments({ referrerRewardSettled: true })).toBe(2);
  });

  it('idempotent, et ne touche pas un filleul créé après la mise en place du contrôle', async () => {
    const parrain = { _id: oid() };
    await users.insertMany([parrain, filleul(parrain._id), filleul(parrain._id)]);
    fausseArchive();
    expect(lancer({ APPLIQUER: 'oui' }).status).toBe(0);

    const recent = filleul(parrain._id, { referrerRewardSettled: false });
    await users.insertOne(recent);
    const avant = await users.find({}).sort({ _id: 1 }).toArray();

    const r = lancer({ APPLIQUER: 'oui' });
    expect(r.stdout).toContain('rien à marquer');
    expect(await users.find({}).sort({ _id: 1 }).toArray()).toEqual(avant);
    expect((await users.findOne({ _id: parrain._id })).referralRewardsGiven).toBe(2);
    expect((await users.findOne({ _id: recent._id })).referrerRewardSettled).toBe(false);
  });

  it('application refusée sans archive du jour, rien n\'est écrit', async () => {
    const parrain = { _id: oid() };
    await users.insertMany([parrain, filleul(parrain._id)]);
    const r = lancer({ APPLIQUER: 'oui' });
    expect(r.status).not.toBe(0);
    expect(await users.countDocuments({ referrerRewardSettled: true })).toBe(0);
  });

  it('retour arrière : la commande de la procédure retire les deux champs', async () => {
    const parrain = { _id: oid() };
    await users.insertMany([parrain, filleul(parrain._id)]);
    fausseArchive();
    expect(lancer({ APPLIQUER: 'oui' }).status).toBe(0);

    const doc = fs.readFileSync(path.join(__dirname, '../../docs/exploitation/migration-parrainage.md'), 'utf8');
    const eval_ = doc.match(/--eval '([^']+)'/)[1];
    const r = spawnSync('mongosh', ['--nodb', '--quiet', '--eval', eval_], {
      encoding: 'utf8', env: { PATH: process.env.PATH, HOME: process.env.HOME, MONGO_URI_CONTROLE: uri },
    });
    expect(r.status).toBe(0);
    expect(await users.countDocuments({ $or: [{ referrerRewardSettled: { $exists: true } }, { referralRewardsGiven: { $exists: true } }] })).toBe(0);
  });
});
