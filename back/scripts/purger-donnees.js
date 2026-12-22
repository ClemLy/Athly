'use strict';

/**
 * Purge des données arrivées en fin de conservation (#70).
 *
 *   node back/scripts/purger-donnees.js               simulation, aucune écriture
 *   node back/scripts/purger-donnees.js --appliquer   suppression
 *
 * MONGO_URI_PURGE : base à traiter. back/.env n'est pas lu.
 * BASE_CIBLE      : nom attendu de cette base, pour ne pas se tromper de cible.
 * Le script n'affiche que des nombres. Voir docs/exploitation/deploiement-correctifs.md.
 */
const mongoose = require('mongoose');
const { purge, report } = require('../services/purge.service');

async function main() {
  const { MONGO_URI_PURGE, BASE_CIBLE } = process.env;
  const args = process.argv.slice(2);
  if (args.some((a) => a !== '--appliquer')) throw new Error('Option inconnue.');
  if (!MONGO_URI_PURGE || !BASE_CIBLE) throw new Error('MONGO_URI_PURGE et BASE_CIBLE sont obligatoires.');
  const apply = args.includes('--appliquer');

  try {
    await mongoose.connect(MONGO_URI_PURGE, { autoIndex: false, autoCreate: false });
  } catch (err) {
    // Le message de MongoDB contient l'hôte : il n'est pas affiché.
    throw new Error(`Connexion impossible (${err.name}).`, { cause: err });
  }
  if (mongoose.connection.name !== BASE_CIBLE) throw new Error("La base de l'URI n'est pas BASE_CIBLE.");
  console.log(report(await purge({ apply }), apply));
}

main()
  .catch((err) => { console.error(`ÉCHEC : ${err.message}`); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
