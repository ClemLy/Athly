import { isDebugLog } from './debugLogs';

// ─── XP du compte (décision 0004) ─────────────────────────────────────────────
// Même calcul que back/utils/accountXp.js : les deux doivent rester identiques,
// sinon l'XP affichée et celle du compte divergent.
//
// XP du compte = max(plancher, entrées couvertes) + entrées ajoutées au plancher.
// Ici le maximum est obtenu par une entrée de complément : la somme de
// l'historique local donne directement l'XP du compte.

export const ACCOUNT_XP_ID = 'log-account-xp';

const xpOf = (log) => Math.max(0, Number(log.xpEarned) || 0);
const time = (d) => new Date(d).getTime() || 0;

/**
 * Une entrée marquée s'ajoute au plancher, sauf si elle date d'avant son calcul :
 * le plancher peut alors déjà la contenir.
 * @param {object} log
 * @param {string|null} floorAt
 * @returns {boolean}
 */
export function isAboveFloor(log, floorAt) {
  if (log.aboveFloor !== true) return false;
  return !floorAt || time(log.date) >= time(floorAt);
}

/**
 * Recalcule l'entrée « XP déjà gagnée sur ton compte ». Les entrées ajoutées au
 * plancher ne la réduisent jamais.
 * @param {object[]} logs
 * @param {{ xpFloor: number|null, xpFloorAt?: string|null }} floor plancher null : rien ne change
 * @returns {object[]}
 */
export function withComplement(logs, { xpFloor, xpFloorAt = null }) {
  if (xpFloor == null) return logs;
  const others = logs.filter((l) => l.id !== ACCOUNT_XP_ID);
  // Les entrées des outils de test ne sont pas sauvegardées : elles ne comptent pas.
  const covered = others
    .filter((l) => !isDebugLog(l) && !isAboveFloor(l, xpFloorAt))
    .reduce((sum, l) => sum + xpOf(l), 0);
  const gap = Math.round(xpFloor - covered);
  if (gap <= 0) return others;
  const oldest = others.length ? Math.min(...others.map((l) => time(l.date))) : Date.now();
  return [...others, {
    id: ACCOUNT_XP_ID,
    type: 'item_bonus',
    name: 'XP déjà gagnée sur ton compte',
    date: new Date(oldest - 1000).toISOString(),
    exercises: [], totalVolume: 0, setsCompleted: 0, totalSets: 0, muscleDistribution: {},
    durationSeconds: 0, notes: '',
    xpEarned: gap,
  }];
}
