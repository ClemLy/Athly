/* global connect, print */
// Marque comme supprimées les entrées de test (#114) de l'historique sauvegardé d'un compte.
// Dry-run par défaut : n'écrit que si APPLIQUER=oui.
// Une entrée visée passe à deleted: true et data: null, comme une suppression faite par l'app.
// user.xp, xpFloor et les autres documents ne sont pas modifiés.
//
// Base : BASE_CIBLE (athly_staging par défaut). athly, test et les bases système sont refusées.
// Une base de bascule se nomme explicitement, par exemple BASE_CIBLE=athly_v2.
// Une archive du jour doit exister dans ~/AthlySauvegardes (SAUVEGARDE_DIR pour un essai).
//
// Lecture de l'URI sans l'écrire dans un fichier :
//   read -rs "MONGO_URI_CONTROLE?URI : "; export MONGO_URI_CONTROLE
//   COMPTE_EMAIL="..." [BASE_CIBLE=nom] [APPLIQUER=oui] mongosh --nodb --quiet \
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

const cible = process.env.BASE_CIBLE || 'athly_staging';
const refusees = ['athly', 'test', 'admin', 'local', 'config', 'sample_mflix'];
if (!/^[a-z][a-z0-9_]{2,40}$/.test(cible) || refusees.includes(cible)) {
  throw new Error('BASE_CIBLE invalide ou interdite');
}

const LIBELLES = ['[DEBUG:XP]', '[DEBUG:SESSION]', '[DEBUG:REPS]', '[DEBUG:STREAK]'];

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

const compte = base.getCollection('users').findOne({ email }, { _id: 1 });
if (!compte) throw new Error('Compte introuvable dans cette base');

const items = base.getCollection('clouditems');
const filtre = { user: compte._id, kind: 'logs', deleted: false, 'data.name': { $in: LIBELLES } };

print(`base : ${cible}`);
let total = 0;
for (const libelle of LIBELLES) {
  const n = items.countDocuments({ ...filtre, 'data.name': libelle });
  total += n;
  print(`  ${libelle} : ${n}`);
}
print(`entrées visées : ${total}`);

if (!appliquer) {
  print('rien n\'a été modifié');
} else if (total === 0) {
  print('rien à marquer');
} else {
  const r = items.updateMany(filtre, { $set: { deleted: true, data: null } });
  print(`entrées marquées supprimées : ${r.modifiedCount}`);
  print(`entrées de test restantes : ${items.countDocuments(filtre)}`);
  print('user.xp et xpFloor non modifiés');
}
