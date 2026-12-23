'use strict';

/**
 * Lecture et suivi des signalements (#86).
 *
 *   node back/scripts/signalements.js                 liste ceux qui sont à traiter
 *   node back/scripts/signalements.js --tous          liste aussi les traités
 *   node back/scripts/signalements.js --traiter <id>  marque un signalement comme traité
 *
 * MONGO_URI_SIGNALEMENTS : base à lire. back/.env n'est pas lu.
 * BASE_CIBLE             : nom attendu de cette base, pour ne pas se tromper de cible.
 * Le script ne sanctionne personne. Voir docs/exploitation/traiter-signalements.md.
 */
const mongoose = require('mongoose');
const Report = require('../models/Report');
require('../models/User');

const MOTIFS = { pseudo: 'pseudo offensant', harcelement: 'harcèlement', triche: 'triche', autre: 'autre' };

// Le pseudo et le texte sont saisis par des utilisateurs : sans caractère de
// contrôle, ils ne peuvent ni piloter le terminal ni imiter une autre ligne.
const lisible = (texte) => String(texte ?? '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').trim();
const tag = (user) => (user ? `${lisible(user.pseudo)}#${user.discriminator ?? '????'} (${user._id})` : 'compte supprimé');
const jour = (date) => date.toISOString().slice(0, 16).replace('T', ' ');

async function lister(tous) {
  const reports = await Report.find(tous ? {} : { status: 'open' }).sort({ createdAt: 1 })
    .populate('reporter reported', 'pseudo discriminator').lean();
  console.log(`${reports.length} signalement(s)${tous ? '' : ' à traiter'}`);
  for (const r of reports) {
    console.log(`\n${r._id}  ${jour(r.createdAt)} UTC  ${r.status === 'open' ? 'à traiter' : `traité le ${jour(r.handledAt)} UTC`}`);
    console.log(`  Motif   : ${MOTIFS[r.reason]}`);
    console.log(`  Visé    : ${tag(r.reported)}`);
    console.log(`  Auteur  : ${tag(r.reporter)}`);
    if (r.text) console.log(`  Détail  : ${lisible(r.text)}`);
  }
}

async function traiter(id) {
  if (!mongoose.isValidObjectId(id)) throw new Error('Identifiant de signalement invalide.');
  const done = await Report.findOneAndUpdate({ _id: id, status: 'open' }, { $set: { status: 'handled', handledAt: new Date() } });
  if (!done) throw new Error("Aucun signalement à traiter n'a cet identifiant.");
  console.log(`Signalement ${id} marqué comme traité.`);
}

async function main() {
  const { MONGO_URI_SIGNALEMENTS, BASE_CIBLE } = process.env;
  const [option, id, ...reste] = process.argv.slice(2);
  const valide = reste.length === 0 && (
    option === undefined || (option === '--tous' && id === undefined) || (option === '--traiter' && id !== undefined));
  if (!valide) throw new Error('Options : aucune, --tous, ou --traiter <id>.');
  if (!MONGO_URI_SIGNALEMENTS || !BASE_CIBLE) throw new Error('MONGO_URI_SIGNALEMENTS et BASE_CIBLE sont obligatoires.');

  try {
    await mongoose.connect(MONGO_URI_SIGNALEMENTS, { autoIndex: false, autoCreate: false });
  } catch (err) {
    // Le message de MongoDB contient l'hôte : il n'est pas affiché.
    throw new Error(`Connexion impossible (${err.name}).`, { cause: err });
  }
  if (mongoose.connection.name !== BASE_CIBLE) throw new Error("La base de l'URI n'est pas BASE_CIBLE.");
  await (option === '--traiter' ? traiter(id) : lister(option === '--tous'));
}

main()
  .catch((err) => { console.error(`ÉCHEC : ${err.message}`); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
