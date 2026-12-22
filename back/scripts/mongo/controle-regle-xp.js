/* global connect, print */
// Lecture seule (décision 0004). Compare, pour chaque compte sauvegardé, l'XP enregistrée à celle
// que la règle de back/utils/accountXp.js calcule. Affiche uniquement des nombres.
// À lancer depuis la racine du dépôt, avec un accès en lecture seule :
//   read -rs "MONGO_URI_CONTROLE?URI : "; export MONGO_URI_CONTROLE
//   BASE_CIBLE=<base> mongosh --nodb --quiet --file back/scripts/mongo/controle-regle-xp.js
const path = require('path');
const { accountXp } = require(path.resolve('back/utils/accountXp.js'));

const uri = process.env.MONGO_URI_CONTROLE;
if (!uri) throw new Error('Définir MONGO_URI_CONTROLE');
const cible = process.env.BASE_CIBLE;
if (!cible) throw new Error('Définir BASE_CIBLE');
const base = connect(uri);
if (base.getName() !== cible) throw new Error('La base de l\'URI ne correspond pas à BASE_CIBLE');

const items = base.getCollection('clouditems');
const n = { comptes: 0, plancher: 0, sousPlancher: 0, identique: 0, hausse: 0, baisse: 0, baisseMax: 0, sansPlancher: 0 };

base.getCollection('users').find({}, { xp: 1, xpFloor: 1, xpFloorAt: 1 }).forEach((u) => {
  const logs = items.find({ user: u._id, kind: 'logs', deleted: false }).toArray()
    .map((i) => ({ ...i.data, id: i.clientId }));
  if (logs.length === 0) return;
  n.comptes += 1;
  // Plancher pas encore calculé : le serveur le calcule à la première synchronisation.
  if (u.xpFloor == null) { n.sansPlancher += 1; return; }
  n.plancher += 1;
  if (accountXp(logs, 0) < u.xpFloor) n.sousPlancher += 1;
  const ecart = Math.round(accountXp(logs, u.xpFloor, u.xpFloorAt)) - Math.round(u.xp || 0);
  if (ecart === 0) n.identique += 1;
  else if (ecart > 0) n.hausse += 1;
  else { n.baisse += 1; n.baisseMax = Math.max(n.baisseMax, -ecart); }
});

print(`comptes avec un historique sauvegardé : ${n.comptes}`);
print(`  plancher pas encore calculé : ${n.sansPlancher}`);
print(`  avec un plancher : ${n.plancher}, dont ${n.sousPlancher} avec une somme sous le plancher`);
print(`XP inchangée : ${n.identique}`);
print(`XP en hausse : ${n.hausse}`);
print(`XP en baisse : ${n.baisse}${n.baisse ? `, au plus ${n.baisseMax} XP` : ''}`);
