/* global connect, print */
// Efface les jetons de notification de la base de répétition. Refuse toute autre base.
// MONGO_URI_CONTROLE="..." mongosh --nodb --quiet --file back/scripts/mongo/neutraliser-staging.js
const uri = process.env.MONGO_URI_CONTROLE;
if (!uri) throw new Error('Définir MONGO_URI_CONTROLE');
const base = connect(uri);
if (base.getName() !== 'athly_staging') throw new Error('Seule la base athly_staging est acceptée');

const res = base.getCollection('users').updateMany({ pushToken: { $ne: null } }, { $set: { pushToken: null } });
print(`jetons de notification effacés : ${res.modifiedCount}`);
print(`restants : ${base.getCollection('users').countDocuments({ pushToken: { $ne: null } })}`);
