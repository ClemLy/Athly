import { Platform } from 'react-native';
import { APPLIED_KEY, CHECK_INTERVAL_MS, shouldCheck } from '../utils/updateState';

// ─── Mise à jour de la PWA (#198) ─────────────────────────────────────────────
// Le service worker (public/sw.js) garde la nouvelle version en attente. Ce
// module la détecte, la signale à l'interface et ne l'active que sur demande.
// Hors web, ou sans service worker (localhost), tout est inactif.

const isWeb = Platform.OS === 'web'
  && typeof window !== 'undefined'
  && typeof navigator !== 'undefined'
  && 'serviceWorker' in navigator;

const CONFIRMATION_MS = 8000;
const FALLBACK_RELOAD_MS = 4000;
const INSTALL_WAIT_MS = 15000;

let state = { waiting: false, reloadNeeded: false, justUpdated: false };
const listeners = new Set();
let registration = null;
let started = false;
let lastCheckAt = null;
let reloadRequested = false;

function setState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l(state));
}

export function getUpdateState() {
  return state;
}

export function subscribeUpdate(listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Identifiant du build qui tourne, écrit dans index.html par scripts/stamp-build.js. */
export function getRunningBuild() {
  if (typeof document === 'undefined') return null;
  return document.querySelector('meta[name="athly-build"]')?.getAttribute('content') || null;
}

function watchWorker(worker) {
  const onChange = () => {
    if (worker.state === 'installed' && navigator.serviceWorker.controller) setState({ waiting: true });
  };
  worker.addEventListener('statechange', onChange);
  onChange();
}

function trackRegistration(reg) {
  if (registration === reg) return;
  registration = reg;
  // Sans contrôleur, c'est la première installation : rien à mettre à jour.
  if (reg.waiting && navigator.serviceWorker.controller) setState({ waiting: true });
  // Une installation peut déjà être en cours quand l'app démarre
  if (reg.installing) watchWorker(reg.installing);
  reg.addEventListener('updatefound', () => {
    if (reg.installing) watchWorker(reg.installing);
  });
}

function readAppliedFlag() {
  try {
    const raw = window.localStorage.getItem(APPLIED_KEY);
    if (!raw) return false;
    window.localStorage.removeItem(APPLIED_KEY);
    return Date.now() - Number(raw) < 2 * 60 * 1000;
  } catch {
    return false;
  }
}

function waitForInstall(worker) {
  return new Promise((resolve) => {
    if (worker.state === 'installed' || worker.state === 'redundant') { resolve(); return; }
    const done = () => {
      if (worker.state === 'installed' || worker.state === 'redundant') {
        worker.removeEventListener('statechange', done);
        resolve();
      }
    };
    worker.addEventListener('statechange', done);
    setTimeout(resolve, INSTALL_WAIT_MS);
  });
}

/**
 * Cherche une nouvelle version auprès du serveur.
 * @returns {Promise<'available'|'up-to-date'|'error'|'unsupported'>}
 */
export async function checkForUpdate() {
  if (!isWeb) return 'unsupported';
  const reg = registration || await navigator.serviceWorker.getRegistration();
  if (!reg) return 'unsupported';
  trackRegistration(reg);
  if (state.waiting || state.reloadNeeded) return 'available';
  try {
    await reg.update();
    lastCheckAt = Date.now();
    if (reg.installing) await waitForInstall(reg.installing);
  } catch {
    return 'error';
  }
  if (reg.waiting && navigator.serviceWorker.controller) {
    setState({ waiting: true });
    return 'available';
  }
  return 'up-to-date';
}

function checkQuietly() {
  if (!shouldCheck({ now: Date.now(), lastCheckAt })) return;
  checkForUpdate().catch(() => {});
}

/**
 * Active la nouvelle version puis recharge la page. L'appelant vérifie avant
 * qu'aucune séance n'est en cours.
 */
export function applyUpdate() {
  if (!isWeb) return;
  try { window.localStorage.setItem(APPLIED_KEY, String(Date.now())); } catch { /* navigation privée */ }
  const waiting = registration && registration.waiting;
  if (!waiting) {
    window.location.reload();
    return;
  }
  reloadRequested = true;
  waiting.postMessage({ type: 'SKIP_WAITING' });
  // Filet : si le changement de contrôleur n'arrive pas, on recharge quand même.
  setTimeout(() => window.location.reload(), FALLBACK_RELOAD_MS);
}

export function startUpdateWatch() {
  if (!isWeb || started) return;
  started = true;

  if (readAppliedFlag()) {
    setState({ justUpdated: true });
    setTimeout(() => setState({ justUpdated: false }), CONFIRMATION_MS);
  }

  let hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; }
    if (reloadRequested) window.location.reload();
    else setState({ reloadNeeded: true, waiting: false });
  });

  navigator.serviceWorker.getRegistration().then((reg) => { if (reg) trackRegistration(reg); }).catch(() => {});
  navigator.serviceWorker.ready.then(trackRegistration).catch(() => {});

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkQuietly();
  });
  window.addEventListener('online', checkQuietly);
  setInterval(() => {
    if (document.visibilityState === 'visible') checkQuietly();
  }, CHECK_INTERVAL_MS);
}
