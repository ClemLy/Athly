'use strict';

const { isDebugLog } = require('./debugLogs');

// ─── XP du compte (décision 0004) ─────────────────────────────────────────────
// Même calcul que front/src/utils/accountXp.js : les deux doivent rester
// identiques, sinon l'XP affichée et celle du compte divergent.

const ACCOUNT_XP_ID = 'log-account-xp';
const RESTORED_PREFIX = 'log-srv-';

const xpOf = (log) => {
  const xp = Number(log.xpEarned);
  return Number.isFinite(xp) && xp > 0 ? xp : 0;
};

/**
 * Une entrée marquée s'ajoute au plancher, sauf si elle date d'avant son calcul :
 * le plancher peut alors déjà la contenir.
 * @param {object} log
 * @param {Date|string|null} floorAt
 */
function isAboveFloor(log, floorAt) {
  if (log.aboveFloor !== true) return false;
  if (!floorAt) return true;
  return new Date(log.date).getTime() >= new Date(floorAt).getTime();
}

/**
 * XP du compte = max(plancher, entrées couvertes) + entrées ajoutées au plancher.
 * L'entrée de complément est ignorée : elle ne sert qu'à l'affichage du téléphone.
 * Une séance reconstruite ne compte pas si la vraie séance est là.
 * @param {object[]} logs entrées d'historique non supprimées
 * @param {number|null} floor
 * @param {Date|string|null} [floorAt] date de calcul du plancher, si connue
 * @returns {number}
 */
function accountXp(logs, floor, floorAt = null) {
  const kept = logs.filter((l) => l && l.id !== ACCOUNT_XP_ID && !isDebugLog(l));
  const isRestored = (l) => String(l.id || '').startsWith(RESTORED_PREFIX);
  const real = new Set(kept.filter((l) => l.serverWorkoutId && !isRestored(l)).map((l) => l.serverWorkoutId));

  let covered = 0;
  let added = 0;
  for (const log of kept) {
    if (isRestored(log) && real.has(log.serverWorkoutId)) continue;
    if (isAboveFloor(log, floorAt)) added += xpOf(log);
    else covered += xpOf(log);
  }
  return Math.max(floor || 0, covered) + added;
}

module.exports = { ACCOUNT_XP_ID, isAboveFloor, accountXp };
