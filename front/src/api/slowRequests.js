// Suivi des requêtes lentes : alimente le bandeau « le serveur démarre ».
// Le bandeau reste affiché tant qu'une requête compte comme en attente. Une
// requête qui ne se termine jamais (application suspendue en arrière-plan,
// connexion coupée sans erreur) doit donc cesser de compter, sinon le bandeau
// ne partirait plus. Le délai du client axios est de 30 s : au-delà, on la
// retire du compte.
export const SLOW_REQUEST_MS = 4000;
export const PENDING_EXPIRY_MS = 35000;

const pending = new Map(); // id → { slowTimer, expiryTimer }
const listeners = new Set();
let slowState = false;
let seq = 0;

function setSlow(next) {
  if (slowState === next) return;
  slowState = next;
  listeners.forEach((fn) => fn(next));
}

function release(id) {
  const entry = pending.get(id);
  if (!entry) return;
  clearTimeout(entry.slowTimer);
  clearTimeout(entry.expiryTimer);
  pending.delete(id);
  if (pending.size === 0) setSlow(false);
}

export function subscribeSlowRequests(fn) {
  listeners.add(fn);
  fn(slowState);
  return () => listeners.delete(fn);
}

export function startTracking() {
  const id = ++seq;
  pending.set(id, {
    slowTimer: setTimeout(() => setSlow(true), SLOW_REQUEST_MS),
    expiryTimer: setTimeout(() => release(id), PENDING_EXPIRY_MS),
  });
  return id;
}

export function endTracking(id) {
  if (id) release(id);
}

export function resetTracking() {
  [...pending.keys()].forEach(release);
  setSlow(false);
}
