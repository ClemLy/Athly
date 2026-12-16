// Entrées d'historique créées par les outils de test (réglages développeur).
// Elles restent sur l'appareil : ni envoyées au compte, ni affichées, ni
// comptées dans les séances et les séries. Reconnues par le champ `debug`
// (entrées récentes) ou par un des libellés exacts (entrées plus anciennes).
export const DEBUG_LOG_NAMES = ['[DEBUG:XP]', '[DEBUG:SESSION]', '[DEBUG:REPS]', '[DEBUG:STREAK]'];

const NAMES = new Set(DEBUG_LOG_NAMES);

export const isDebugLog = (log) => !!log && (log.debug === true || NAMES.has(log.name));

export const withoutDebugLogs = (logs) => (Array.isArray(logs) ? logs.filter((l) => !isDebugLog(l)) : []);
