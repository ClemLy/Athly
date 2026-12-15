/* global connect, print */
// Efface les jetons de notification de la base de répétition. Refuse toute autre base.
// MONGO_URI_CONTROLE="..." mongosh --nodb --quiet --file back/scripts/mongo/neutraliser-staging.js
//
// Étape facultative : fixer un mot de passe de test connu sur un compte.
//   STAGING_COMPTE_TEST            email du compte (une seule personne, dans athly_staging)
//   STAGING_HASH_MOT_DE_PASSE      hash bcrypt du mot de passe, calculé par restaurer-staging.sh
// Le compte est aussi marqué vérifié. Sans STAGING_COMPTE_TEST, cette étape ne fait rien.
const uri = process.env.MONGO_URI_CONTROLE;
if (!uri) throw new Error('Définir MONGO_URI_CONTROLE');
const base = connect(uri);
if (base.getName() !== 'athly_staging') throw new Error('Seule la base athly_staging est acceptée');

const users = base.getCollection('users');
const res = users.updateMany({ pushToken: { $ne: null } }, { $set: { pushToken: null } });
print(`jetons de notification effacés : ${res.modifiedCount}`);
print(`restants : ${users.countDocuments({ pushToken: { $ne: null } })}`);

const email = (process.env.STAGING_COMPTE_TEST || '').trim().toLowerCase();
if (email) {
  const hash = process.env.STAGING_HASH_MOT_DE_PASSE || '';
  if (!/^\$2[aby]\$\d{2}\$.{53}$/.test(hash)) throw new Error('STAGING_HASH_MOT_DE_PASSE absent ou invalide');
  const r = users.updateOne(
    { email },
    { $set: { password: hash, isVerified: true }, $unset: { verificationCode: '', codeExpires: '' } },
  );
  print(`mot de passe de test défini sur ${r.modifiedCount} compte (trouvé : ${r.matchedCount})`);
}
