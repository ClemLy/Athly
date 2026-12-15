/* global connect, print */
// Recrée l'index de users.referralCode en unique et sparse, comme le déclare le modèle.
// Par défaut, seule la base athly_staging est acceptée. Une autre base doit être nommée
// explicitement avec BASE_CIBLE ; athly, test et les bases système sont toujours refusées.
// MONGO_URI_CONTROLE="..." [BASE_CIBLE=nom] mongosh --nodb --quiet --file back/scripts/mongo/corriger-index-referralcode.js
const uri = process.env.MONGO_URI_CONTROLE;
if (!uri) throw new Error('Définir MONGO_URI_CONTROLE');

const cible = process.env.BASE_CIBLE || 'athly_staging';
const refusees = ['athly', 'test', 'admin', 'local', 'config', 'sample_mflix'];
if (!/^[a-z][a-z0-9_]{2,40}$/.test(cible) || refusees.includes(cible)) {
  throw new Error('BASE_CIBLE invalide ou interdite');
}

const base = connect(uri);
if (base.getName() !== cible) throw new Error('La base de l\'URI ne correspond pas à BASE_CIBLE');

const users = base.getCollection('users');
const existant = users.getIndexes().find((i) => i.name === 'referralCode_1');
if (existant && existant.unique && existant.sparse) {
  print('index referralCode_1 déjà unique et sparse : rien à faire');
} else {
  const doublons = users.aggregate([
    { $match: { referralCode: { $type: 'string' } } },
    { $group: { _id: '$referralCode', n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
    { $count: 'n' },
  ]).toArray();
  if (doublons.length && doublons[0].n > 0) {
    throw new Error(`${doublons[0].n} code(s) de parrainage en double : index non modifié`);
  }
  if (existant) users.dropIndex('referralCode_1');
  users.createIndex({ referralCode: 1 }, { name: 'referralCode_1', unique: true, sparse: true });
  print(`index referralCode_1 ${existant ? 'recréé' : 'créé'} en unique et sparse`);
}
const i = users.getIndexes().find((x) => x.name === 'referralCode_1');
print(`vérification : unique ${i.unique === true}, sparse ${i.sparse === true}`);
