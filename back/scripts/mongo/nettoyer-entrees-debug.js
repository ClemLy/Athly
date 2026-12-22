/* global connect, print */
// Marque comme supprimées les entrées de test (#114) de l'historique sauvegardé d'un compte.
// Dry-run par défaut : n'écrit que si APPLIQUER=oui.
// Une entrée visée passe à deleted: true et data: null, comme une suppression faite par l'app.
//
// Sans OPTION_XP, user.xp et xpFloor ne sont pas modifiés.
// Avec OPTION_XP=2 (décision 0001, entrées de test) : l'XP des entrées nettoyées est retranchée
// de xpFloor (jamais sous zéro). user.xp est recalculée avec le nouveau plancher et la règle du
// serveur (décision 0004), sans dépasser l'XP actuelle, puis le niveau et le rang suivent. C'est la
// valeur que le serveur calcule à la synchronisation suivante : elle ne change plus ensuite.
// Le plancher est un mécanisme de migration : cette option vise le seul compte qui en avait besoin.
//
// Base : BASE_CIBLE (athly_staging par défaut). athly, test et les bases système sont refusées.
// Une base de bascule se nomme explicitement, par exemple BASE_CIBLE=athly_v2.
// Une archive du jour doit exister dans ~/AthlySauvegardes (SAUVEGARDE_DIR pour un essai).
// À lancer depuis la racine du dépôt (OPTION_XP=2 relit back/utils).
//
// Lecture de l'URI sans l'écrire dans un fichier :
//   read -rs "MONGO_URI_CONTROLE?URI : "; export MONGO_URI_CONTROLE
//   COMPTE_EMAIL="..." [BASE_CIBLE=nom] [OPTION_XP=2] [APPLIQUER=oui] mongosh --nodb --quiet \
//     --file back/scripts/mongo/nettoyer-entrees-debug.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const uri = process.env.MONGO_URI_CONTROLE;
if (!uri) throw new Error('Définir MONGO_URI_CONTROLE');
const email = (process.env.COMPTE_EMAIL || '').trim().toLowerCase();
if (!email) throw new Error('Définir COMPTE_EMAIL (un seul compte à la fois)');
const appliquer = process.env.APPLIQUER === 'oui';

const optionBrute = process.env.OPTION_XP || '';
if (optionBrute !== '' && optionBrute !== '2') throw new Error('OPTION_XP vaut 2 ou n\'est pas défini');
const option2 = optionBrute === '2';

const cible = process.env.BASE_CIBLE || 'athly_staging';
const refusees = ['athly', 'test', 'admin', 'local', 'config', 'sample_mflix'];
if (!/^[a-z][a-z0-9_]{2,40}$/.test(cible) || refusees.includes(cible)) {
  throw new Error('BASE_CIBLE invalide ou interdite');
}

const LIBELLES = ['[DEBUG:XP]', '[DEBUG:SESSION]', '[DEBUG:REPS]', '[DEBUG:STREAK]'];

let niveaux = null;
let accountXp = null;
if (option2) {
  try {
    niveaux = require(path.resolve('back/utils/levelHelpers.js'));
    ({ accountXp } = require(path.resolve('back/utils/accountXp.js')));
  } catch (erreur) {
    throw new Error('Lancer le script depuis la racine du dépôt (OPTION_XP=2 relit back/utils)', { cause: erreur });
  }
}

// Archive du jour : athly-AAAA-MM-JJ-HHMM.gz avec son empreinte, non vide, empreinte vérifiée.
function archiveDuJour() {
  const dossier = process.env.SAUVEGARDE_DIR || path.join(os.homedir(), 'AthlySauvegardes');
  const d = new Date();
  const jour = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  const motif = new RegExp(`^athly-${jour}-\\d{4}\\.gz$`);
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
const compte = users.findOne({ email }, { _id: 1, xp: 1, xpFloor: 1, xpFloorAt: 1, level: 1 });
if (!compte) throw new Error('Compte introuvable dans cette base');

const items = base.getCollection('clouditems');
const filtre = { user: compte._id, kind: 'logs', deleted: false, 'data.name': { $in: LIBELLES } };

// Même lecture de l'XP d'une entrée que le serveur (back/utils/accountXp.js).
const xpDe = { $max: [0, { $convert: { input: '$data.xpEarned', to: 'double', onError: 0, onNull: 0 } }] };
const sommeXp = (match) => {
  const [r] = items.aggregate([{ $match: match }, { $group: { _id: null, xp: { $sum: xpDe } } }]).toArray();
  return r ? Math.round(r.xp) : 0;
};

print(`base : ${cible}`);
let total = 0;
for (const libelle of LIBELLES) {
  const n = items.countDocuments({ ...filtre, 'data.name': libelle });
  total += n;
  print(`  ${libelle} : ${n}`);
}
print(`entrées visées : ${total}`);

// Option 2 : valeurs calculées avant toute écriture.
let plan = null;
if (option2 && total > 0) {
  const xpTest = sommeXp(filtre);
  const vraies = items.find({ user: compte._id, kind: 'logs', deleted: false }).toArray()
    .map((i) => ({ ...i.data, id: i.clientId }));
  const xpAvant = Math.round(compte.xp || 0);
  const plancherAvant = compte.xpFloor == null ? null : Math.round(compte.xpFloor);
  const plancherApres = plancherAvant == null ? null : Math.max(0, plancherAvant - xpTest);
  const xpApres = Math.round(Math.min(xpAvant, accountXp(vraies, plancherApres, compte.xpFloorAt)));
  const niveauApres = niveaux.levelFromXP(xpApres);
  plan = {
    xpTest, xpAvant, xpApres, plancherAvant, plancherApres,
    niveauAvant: compte.level, niveauApres, rangApres: niveaux.getRankForLevel(niveauApres),
  };
  print('option 2 : XP des entrées de test retranchée du plancher et de l\'XP du compte');
  print(`  XP de test retranchée : ${plan.xpTest}`);
  print(`  plancher : ${plancherAvant == null ? 'non calculé (inchangé)' : `${plancherAvant} -> ${plancherApres}`}`);
  print(`  XP du compte : ${xpAvant} -> ${xpApres}`);
  print(`  niveau : ${plan.niveauAvant} -> ${niveauApres}`);
} else if (option2) {
  print('option 2 : aucune entrée visée, XP du compte inchangée');
}

if (!appliquer) {
  print('rien n\'a été modifié');
} else if (total === 0) {
  print('rien à marquer');
} else {
  const r = items.updateMany(filtre, { $set: { deleted: true, data: null } });
  print(`entrées marquées supprimées : ${r.modifiedCount}`);
  print(`entrées de test restantes : ${items.countDocuments(filtre)}`);
  if (plan) {
    const champs = { xp: plan.xpApres, level: plan.niveauApres, rank: plan.rangApres };
    if (plan.plancherApres != null) champs.xpFloor = plan.plancherApres;
    // Le filtre sur l'XP lue évite d'écraser une valeur qui aurait changé entre-temps.
    const u = users.updateOne({ _id: compte._id, xp: compte.xp ?? null }, { $set: champs });
    if (u.matchedCount === 0) {
      throw new Error(`Entrées marquées mais XP du compte non modifiée (valeur changée entre-temps) : retranché ${plan.xpTest}`);
    }
    print('XP, niveau, rang et plancher du compte mis à jour');
  } else {
    print('user.xp et xpFloor non modifiés');
  }
}
