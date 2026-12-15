/* global connect, print */
// Efface les jetons de notification d'une copie locale. Refuse toute autre cible.
// MONGO_COPIE_URI="mongodb://127.0.0.1:27017/athly_restore" mongosh --nodb --quiet --file back/scripts/mongo/neutraliser.js
const uri = process.env.MONGO_COPIE_URI || '';
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(uri)) {
  throw new Error('MONGO_COPIE_URI doit désigner une base sur 127.0.0.1');
}
const base = connect(uri);
// Un cluster Atlas est toujours un replica set : second garde-fou (tunnel local).
if (base.hello().setName) throw new Error('Replica set détecté : ce n\'est pas la copie locale');

const res = base.getCollection('users').updateMany({ pushToken: { $ne: null } }, { $set: { pushToken: null } });
print(`jetons de notification effacés : ${res.modifiedCount}`);
print(`restants : ${base.getCollection('users').countDocuments({ pushToken: { $ne: null } })}`);
