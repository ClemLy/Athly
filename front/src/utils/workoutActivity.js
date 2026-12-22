// Une séance est-elle en cours ? Lu par la fenêtre de mise à jour, qui se
// trouve hors du contexte de séance (App.js) : un petit état partagé suffit.

let active = false;
const listeners = new Set();

export function setWorkoutActive(value) {
  const next = Boolean(value);
  if (next === active) return;
  active = next;
  listeners.forEach((l) => l(active));
}

export function isWorkoutActive() {
  return active;
}

export function subscribeWorkoutActive(listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
