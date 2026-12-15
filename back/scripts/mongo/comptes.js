/* global connect, print */
// Compte les documents et les index par collection, sans lire de donnée personnelle.
// MONGO_URI_CONTROLE="..." mongosh --nodb --quiet --file back/scripts/mongo/comptes.js
// XP_EMAIL (facultatif) ajoute l'XP d'un seul compte.
const uri = process.env.MONGO_URI_CONTROLE;
if (!uri) throw new Error('Définir MONGO_URI_CONTROLE');
const base = connect(uri);

print(`base : ${base.getName()}`);
for (const name of base.getCollectionNames().filter((n) => !n.startsWith('system.')).sort()) {
  const collection = base.getCollection(name);
  const index = collection.getIndexes().map((i) => i.name).sort();
  print(`${name} : ${collection.countDocuments()} documents, ${index.length} index (${index.join(', ')})`);
}

if (process.env.XP_EMAIL) {
  const user = base.getCollection('users').findOne(
    { email: process.env.XP_EMAIL.toLowerCase() },
    { xp: 1, level: 1, xpFloor: 1 },
  );
  if (!user) print('compte XP_EMAIL introuvable');
  else {
    const logs = base.getCollection('clouditems').countDocuments({ user: user._id, kind: 'logs', deleted: false });
    print(`compte suivi : xp ${user.xp}, niveau ${user.level}, xpFloor ${user.xpFloor ?? 'non calculé'}, entrées d'historique sauvegardées ${logs}`);
  }
}
