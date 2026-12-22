'use strict';

// Le poids, la taille, l'âge et le sexe demandent un accord séparé des
// conditions d'utilisation. Effacer une valeur n'en demande pas.
const HEALTH_FIELDS = ['poids', 'poidsCible', 'taille', 'age', 'sexe'];

function consentRequired() {
  const err = new Error("Donne d'abord ton accord pour l'enregistrement de tes données physiques. Si l'application ne te le demande pas, mets-la à jour.");
  err.statusCode = 403;
  err.code = 'HEALTH_CONSENT_REQUIRED';
  return err;
}

const changesHealthData = (data, current) => HEALTH_FIELDS
  .some((field) => data[field] != null && data[field] !== current[field]);

module.exports = { HEALTH_FIELDS, consentRequired, changesHealthData };
