/* global connect, print */
// Simulation (#109), option 2 : comparer le plancher actuel à celui que donnerait
// la règle actuelle sur une copie locale restaurée d'une sauvegarde antérieure
// (XP de la sauvegarde moins la dernière séance ajoutée par l'ancien code). Le
// plancher n'est jamais abaissé : seuls les relèvements sont comptés.
// N'écrit rien : find uniquement, sur les deux bases.
// MONGO_URI_CONTROLE="..." MONGO_COPIE_URI="mongodb://127.0.0.1:27018/..." \
//   mongosh --nodb --quiet --file back/scripts/mongo/reparer-plancher-option2.js
const uriControle = process.env.MONGO_URI_CONTROLE;
const uriCopie = process.env.MONGO_COPIE_URI;
if (!uriControle || !uriCopie) throw new Error('Définir MONGO_URI_CONTROLE et MONGO_COPIE_URI');
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(uriCopie)) {
  throw new Error('MONGO_COPIE_URI doit viser une base locale');
}
const actuelle = connect(uriControle);
const copie = connect(uriCopie);
const RELEASE = new Date('2026-07-10T00:00:00.000Z');

function lastAddedXp(workouts, userId) {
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

const usersActuels = actuelle.getCollection('users');
const usersCopie = copie.getCollection('users');
const workoutsCopie = copie.getCollection('workouts');

let comparés = 0;
let absentsDeLaCopie = 0;
let sansPlancher = 0;
let relevés = 0;
let identiques = 0;
let plusHauts = 0;
let écartTotal = 0;
let écartMax = 0;

usersActuels.find({}, { xpFloor: 1 }).forEach((u) => {
  const ancien = usersCopie.findOne({ _id: u._id }, { xp: 1 });
  if (!ancien) { absentsDeLaCopie += 1; return; }
  comparés += 1;
  if (u.xpFloor == null) { sansPlancher += 1; return; }
  const proposé = Math.max(0, Math.round((ancien.xp || 0) - lastAddedXp(workoutsCopie, u._id)));
  const écart = proposé - u.xpFloor;
  if (écart > 0) { relevés += 1; écartTotal += écart; écartMax = Math.max(écartMax, écart); }
  else if (écart < 0) plusHauts += 1;
  else identiques += 1;
});

print('SIMULATION : aucune écriture');
print(`comptes présents dans la copie : ${comparés} (absents de la copie : ${absentsDeLaCopie})`);
print(`  sans plancher enregistré : ${sansPlancher}`);
print(`  plancher relevé : ${relevés} (écart cumulé ${écartTotal} XP, écart maximal ${écartMax} XP)`);
print(`  plancher identique : ${identiques}`);
print(`  plancher actuel plus haut, conservé : ${plusHauts}`);
