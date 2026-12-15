'use strict';

// Entrées d'historique créées par les outils de test de l'application.
// Elles ne doivent ni être sauvegardées dans le compte ni compter dans l'XP.
// Reconnues par le champ `debug` ou par un des libellés exacts (anciens clients).
const DEBUG_LOG_NAMES = ['[DEBUG:XP]', '[DEBUG:SESSION]', '[DEBUG:REPS]', '[DEBUG:STREAK]'];

const isDebugLog = (item) =>
  !!item && (item.debug === true || DEBUG_LOG_NAMES.includes(item.name));

module.exports = { DEBUG_LOG_NAMES, isDebugLog };
