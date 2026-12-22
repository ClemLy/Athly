// Garde-fou de version du brouillon de séance (#198).
// Le brouillon porte un numéro de format. Une ancienne version de l'app ne doit
// ni reprendre ni effacer un brouillon écrit par une version plus récente
// (fenêtre restée ouverte pendant une mise à jour).

export const DRAFT_SCHEMA = 1;
export const MAX_RESUME_AGE_MS = 12 * 60 * 60 * 1000;

/**
 * @param {any} saved brouillon lu dans le stockage (déjà décodé), ou null
 * @param {number} now
 * @returns {'resume'|'discard'|'keep'}
 *  - resume : reprendre ;
 *  - discard : illisible ou trop ancien, à effacer ;
 *  - keep : écrit par une version plus récente, ne pas y toucher.
 */
export function classifyDraft(saved, now) {
  if (saved && typeof saved.schema === 'number' && saved.schema > DRAFT_SCHEMA) return 'keep';
  const valid = Boolean(saved)
    && Boolean(saved.state)
    && Array.isArray(saved.state.exercises)
    && saved.state.exercises.length > 0
    && now - (saved.startedAt || 0) < MAX_RESUME_AGE_MS;
  return valid ? 'resume' : 'discard';
}
