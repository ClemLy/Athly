// Règles de la mise à jour de la PWA (#198). Module sans dépendance à React
// Native : testé seul.

export const APPLIED_KEY = 'athly:update:applied';
export const CHECK_INTERVAL_MS = 30 * 60 * 1000;
export const MIN_CHECK_GAP_MS = 5 * 60 * 1000;

/**
 * Ce que le bandeau affiche.
 * - available : nouvelle version prête, bouton « Mettre à jour » ;
 * - deferred : prête, mais une séance est en cours, pas de bouton ;
 * - reload / reload-deferred : une autre fenêtre a déjà activé la nouvelle
 *   version, celle-ci doit être rechargée pour rester cohérente ;
 * - updated : confirmation juste après la mise à jour.
 * @param {{ waiting: boolean, reloadNeeded: boolean, workoutActive: boolean, justUpdated: boolean }} input
 * @returns {{ kind: null|'available'|'deferred'|'reload'|'reload-deferred'|'updated', canApply: boolean }}
 */
export function getBannerState({ waiting, reloadNeeded, workoutActive, justUpdated }) {
  if (reloadNeeded) {
    return workoutActive
      ? { kind: 'reload-deferred', canApply: false }
      : { kind: 'reload', canApply: true };
  }
  if (waiting) {
    return workoutActive
      ? { kind: 'deferred', canApply: false }
      : { kind: 'available', canApply: true };
  }
  if (justUpdated) return { kind: 'updated', canApply: false };
  return { kind: null, canApply: false };
}

/**
 * Vérification automatique : au plus une toutes les 5 minutes.
 * @param {{ now: number, lastCheckAt: number | null, minGapMs?: number }} input
 */
export function shouldCheck({ now, lastCheckAt, minGapMs = MIN_CHECK_GAP_MS }) {
  return lastCheckAt === null || now - lastCheckAt >= minGapMs;
}

/**
 * @param {'available'|'up-to-date'|'error'|'unsupported'} result
 * @returns {string}
 */
export function checkResultMessage(result) {
  switch (result) {
    case 'available': return 'Une nouvelle version est disponible.';
    case 'up-to-date': return 'Tu as la dernière version.';
    case 'unsupported': return 'La mise à jour se fait toute seule sur cet appareil.';
    default: return 'Impossible de vérifier pour l\'instant. Réessaie plus tard.';
  }
}

/**
 * @param {string} version
 * @param {string | null | undefined} build
 */
export function formatVersion(version, build) {
  return build ? `${version} (${build})` : version;
}
