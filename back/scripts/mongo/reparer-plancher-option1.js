/* global connect, print */
// Simulation (#109), option 1 : réinitialiser le plancher des comptes qui n'ont
// aucun historique sauvegardé. Le plancher serait alors recalculé avec la règle
// actuelle (XP du compte moins la dernière séance ajoutée par l'ancien code) à la
// prochaine synchronisation. N'écrit rien : find et aggregate uniquement.
// MONGO_URI_CONTROLE="..." mongosh --nodb --quiet --file back/scripts/mongo/reparer-plancher-option1.js
const uri = process.env.MONGO_URI_CONTROLE;
if (!uri) throw new Error('Définir MONGO_URI_CONTROLE');
const base = connect(uri);
const users = base.getCollection('users');
const items = base.getCollection('clouditems');
const workouts = base.getCollection('workouts');
const RELEASE = new Date('2026-07-10T00:00:00.000Z');

function lastAddedXp(userId) {
  const w = workouts.find({
    user: userId,
    status: { $in: ['finished', 'completed'] },
    serverXpAdded: { $exists: false },
    updatedAt: { $gte: RELEASE },
  }).sort({ completedAt: -1, updatedAt: -1 }).limit(1).toArray()[0];
  if (!w) return 0;
  const xp = Number(w.xpEarned) || 0;
  const duration = Number(w.durationSeconds) || 0;
  if (w.shortSession || duration < 300) return 0;
  return duration < 900 ? Math.round(xp / 10) : xp;
}

let candidats = 0;
let relevé = 0;
let identique = 0;
let abaissé = 0;
let écartTotal = 0;
let écartMax = 0;

users.find({ xpFloor: { $ne: null } }, { xp: 1, xpFloor: 1 }).forEach((u) => {
  if (items.countDocuments({ user: u._id, kind: 'logs', deleted: false }) > 0) return;
  candidats += 1;
  const proposé = Math.max(0, Math.round((u.xp || 0) - lastAddedXp(u._id)));
  const écart = proposé - u.xpFloor;
  if (écart > 0) { relevé += 1; écartTotal += écart; écartMax = Math.max(écartMax, écart); }
  else if (écart < 0) abaissé += 1;
  else identique += 1;
});

print('SIMULATION : aucune écriture');
print(`comptes avec un plancher et sans historique sauvegardé : ${candidats}`);
print(`  plancher relevé par le recalcul : ${relevé} (écart cumulé ${écartTotal} XP, écart maximal ${écartMax} XP)`);
print(`  plancher inchangé : ${identique}`);
print(`  plancher plus bas que l'actuel : ${abaissé}`);
