/* global connect, print */
// Lecture seule (#109). Affiche uniquement des nombres.
// MONGO_URI_CONTROLE="..." mongosh --nodb --quiet --file back/scripts/mongo/plancher-xp.js
const uri = process.env.MONGO_URI_CONTROLE;
if (!uri) throw new Error('Définir MONGO_URI_CONTROLE');
const base = connect(uri);
const users = base.getCollection('users');

const [r] = users.aggregate([
  { $match: { xpFloor: { $ne: null } } },
  { $lookup: {
    from: 'clouditems',
    let: { u: '$_id' },
    pipeline: [
      { $match: { $expr: { $and: [{ $eq: ['$user', '$$u'] }, { $eq: ['$kind', 'logs'] }, { $eq: ['$deleted', false] }] } } },
      { $group: { _id: null, n: { $sum: 1 },
        xp: { $sum: { $max: [0, { $convert: { input: '$data.xpEarned', to: 'double', onError: 0, onNull: 0 } }] } } } },
    ],
    as: 'histoire',
  } },
  { $project: { floor: '$xpFloor', n: { $ifNull: [{ $first: '$histoire.n' }, 0] }, xp: { $ifNull: [{ $first: '$histoire.xp' }, 0] } } },
  { $group: {
    _id: null,
    avecPlancher: { $sum: 1 },
    sansHistorique: { $sum: { $cond: [{ $eq: ['$n', 0] }, 1, 0] } },
    plancherInferieur: { $sum: { $cond: [{ $and: [{ $gt: ['$n', 0] }, { $lt: ['$floor', '$xp'] }] }, 1, 0] } },
    plancherSuperieurOuEgal: { $sum: { $cond: [{ $and: [{ $gt: ['$n', 0] }, { $gte: ['$floor', '$xp'] }] }, 1, 0] } },
  } },
]).toArray();

print(`comptes : ${users.countDocuments()}`);
print(`comptes avec un plancher d'XP enregistré : ${r ? r.avecPlancher : 0}`);
print(`  sans historique sauvegardé : ${r ? r.sansHistorique : 0}`);
print(`  avec historique, plancher inférieur à la somme : ${r ? r.plancherInferieur : 0}`);
print(`  avec historique, plancher supérieur ou égal à la somme : ${r ? r.plancherSuperieurOuEgal : 0}`);
