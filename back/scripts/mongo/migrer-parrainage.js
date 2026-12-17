/* global connect, print */
// Prépare les comptes existants à la limite de coupons de parrainage (#61).
// Dry-run par défaut : n'écrit que si APPLIQUER=oui.
//
// Les filleuls enregistrés avant la limite (champ referrerRewardSettled absent) sont marqués
// traités : leur parrain a déjà reçu son coupon. Le compteur de chaque parrain (referralRewardsGiven)
// monte du nombre de ces filleuls, sans dépasser la limite. Les filleuls créés par l'outil de test
// (adresse mock-referral-...@athly.dev) sont marqués mais ne comptent pas : aucun coupon n'a été donné.
// Un filleul créé après la mise en place du contrôle porte referrerRewardSettled: false et n'est jamais
// touché. Une seconde exécution ne trouve plus rien. À lancer avant de déployer le code qui applique la limite.
//
// Aucune adresse ni aucun identifiant n'est affiché : seulement des nombres.
// Base : BASE_CIBLE (athly_staging par défaut). athly, test et les bases système sont refusées.
// Une base de bascule se nomme explicitement, par exemple BASE_CIBLE=athly_v2.
// Pour appliquer, une archive du jour doit exister dans ~/AthlySauvegardes (SAUVEGARDE_DIR pour un essai).
//
// Lecture de l'URI sans l'écrire dans un fichier :
//   read -rs "MONGO_URI_CONTROLE?URI : "; export MONGO_URI_CONTROLE
//   [BASE_CIBLE=nom] [APPLIQUER=oui] mongosh --nodb --quiet --file back/scripts/mongo/migrer-parrainage.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const uri = process.env.MONGO_URI_CONTROLE;
if (!uri) throw new Error('Définir MONGO_URI_CONTROLE');
const appliquer = process.env.APPLIQUER === 'oui';

const cible = process.env.BASE_CIBLE || 'athly_staging';
const refusees = ['athly', 'test', 'admin', 'local', 'config', 'sample_mflix'];
if (!/^[a-z][a-z0-9_]{2,40}$/.test(cible) || refusees.includes(cible)) {
  throw new Error('BASE_CIBLE invalide ou interdite');
}

// Même valeur que MAX_REWARDED_REFERRALS dans back/services/referral.service.js.
const LIMITE = 10;
const FACTICE = /^mock-referral-.+@athly\.dev$/;

// Archive du jour : athly-AAAA-MM-JJ-HHMM.gz avec son empreinte, non vide, empreinte vérifiée.
function archiveDuJour() {
  const dossier = process.env.SAUVEGARDE_DIR || path.join(os.homedir(), 'AthlySauvegardes');
  const d = new Date();
  const jour = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  const motif = new RegExp(`^[a-z][a-z0-9_]*-${jour}-\\d{4}\\.gz$`);
  const noms = fs.existsSync(dossier) ? fs.readdirSync(dossier).filter((n) => motif.test(n)).sort() : [];
  if (noms.length === 0) throw new Error(`Aucune archive du ${jour} dans le dossier de sauvegarde`);
  const nom = noms[noms.length - 1];
  const archive = path.join(dossier, nom);
  if (fs.statSync(archive).size === 0) throw new Error('Archive du jour vide');
  const fichierEmpreinte = `${archive}.sha256`;
  if (!fs.existsSync(fichierEmpreinte)) throw new Error('Empreinte de l\'archive du jour introuvable');
  const attendue = fs.readFileSync(fichierEmpreinte, 'utf8').trim().split(/\s+/)[0];
  const calculee = crypto.createHash('sha256').update(fs.readFileSync(archive)).digest('hex');
  if (attendue !== calculee) throw new Error('Empreinte de l\'archive du jour différente');
  return nom;
}

if (appliquer) print(`archive du jour vérifiée : ${archiveDuJour()}`);
else print('dry-run : aucune écriture (APPLIQUER=oui pour appliquer)');

const base = connect(uri);
if (base.getName() !== cible) throw new Error('La base de l\'URI ne correspond pas à BASE_CIBLE');
const users = base.getCollection('users');

const heritage = { referredBy: { $type: 'objectId' }, referrerRewardSettled: { $exists: false } };

// Lecture : filleuls à marquer, par parrain, avec le nombre de ceux qui comptent.
const groupes = users.aggregate([
  { $match: heritage },
  { $group: {
    _id: '$referredBy',
    filleuls: { $sum: 1 },
    comptes: { $sum: { $cond: [{ $regexMatch: { input: { $ifNull: ['$email', ''] }, regex: FACTICE } }, 0, 1] } },
  } },
]).toArray();

const parrains = new Map(
  users.find({ _id: { $in: groupes.map((g) => g._id) } }, { referralRewardsGiven: 1 })
    .toArray().map((p) => [String(p._id), p]),
);

let aMarquer = 0;
let parrainsIntrouvables = 0;
let parrainsALaLimite = 0;
let parrainsModifies = 0;
const plan = [];
for (const g of groupes) {
  aMarquer += g.filleuls;
  const parrain = parrains.get(String(g._id));
  if (!parrain) { parrainsIntrouvables += 1; plan.push({ id: g._id, parrain: null }); continue; }
  const avant = parrain.referralRewardsGiven || 0;
  const apres = Math.min(LIMITE, avant + g.comptes);
  if (apres >= LIMITE) parrainsALaLimite += 1;
  if (apres !== avant) parrainsModifies += 1;
  plan.push({ id: g._id, parrain, avant, apres });
}

print(`base : ${cible}`);
print(`filleuls à marquer comme traités : ${aMarquer}`);
print(`parrains concernés : ${groupes.length}`);
print(`  compteur modifié : ${parrainsModifies}`);
print(`  compteur à la limite (${LIMITE}) : ${parrainsALaLimite}`);
print(`  parrain introuvable (filleuls marqués seulement) : ${parrainsIntrouvables}`);

if (!appliquer) {
  print('rien n\'a été modifié');
} else if (aMarquer === 0) {
  print('rien à marquer');
} else {
  let marques = 0;
  let compteurs = 0;
  for (const p of plan) {
    // Les filleuls sont marqués d'abord : une interruption laisse un compteur trop bas, jamais
    // trop haut, et une nouvelle exécution ne recompte pas les filleuls déjà marqués.
    const r = users.updateMany({ ...heritage, referredBy: p.id }, { $set: { referrerRewardSettled: true } });
    marques += r.modifiedCount;
    if (p.parrain && p.apres !== p.avant) {
      // Le filtre sur la valeur lue évite d'écraser un compteur modifié entre-temps.
      const filtre = p.parrain.referralRewardsGiven === undefined
        ? { _id: p.id, referralRewardsGiven: { $exists: false } }
        : { _id: p.id, referralRewardsGiven: p.avant };
      const u = users.updateOne(filtre, { $set: { referralRewardsGiven: p.apres } });
      compteurs += u.modifiedCount;
    }
  }
  print(`filleuls marqués : ${marques}`);
  print(`compteurs réglés : ${compteurs}`);
  print(`filleuls restant à marquer : ${users.countDocuments(heritage)}`);
  if (compteurs !== parrainsModifies) {
    print(`ATTENTION : ${parrainsModifies - compteurs} compteur(s) non réglé(s) (valeur changée entre-temps), à corriger à la main`);
  }
}
