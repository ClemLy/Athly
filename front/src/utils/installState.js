// État de l'installation de la PWA et règle de l'invitation (#197).
// Module sans dépendance à React Native : testé seul.

export const INVITE_STORAGE_KEY = 'athly:device:installInvite:v1';
export const INVITE_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

// Navigateurs tiers et navigateurs intégrés aux applications sur iPhone.
const IOS_NOT_SAFARI = /(CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|LinkedInApp|Snapchat|musical_ly|BytedanceWebview|Pinterest)/i;

/**
 * @param {string} userAgent
 * @param {{ platform?: string, maxTouchPoints?: number }} [nav]
 * @returns {{ isIOS: boolean, isAndroid: boolean, isIOSSafari: boolean }}
 */
export function detectPlatform(userAgent = '', nav = {}) {
  const ua = String(userAgent);
  // Depuis iPadOS 13, l'iPad se présente comme un Mac : on le reconnaît au tactile.
  const iPadAsMac = nav.platform === 'MacIntel' && (nav.maxTouchPoints || 0) > 1;
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || iPadAsMac;
  const isAndroid = !isIOS && /Android/i.test(ua);
  const isIOSSafari = isIOS && /Safari/i.test(ua) && !IOS_NOT_SAFARI.test(ua);
  return { isIOS, isAndroid, isIOSSafari };
}

/**
 * États possibles :
 * - installed : l'app tourne depuis l'écran d'accueil ;
 * - prompt : le navigateur propose sa propre invite d'installation ;
 * - ios-safari : guide Partager, « Sur l'écran d'accueil », Ajouter ;
 * - ios-other : navigateur de l'iPhone qui ne permet pas l'installation, passer par Safari ;
 * - android-manual : menu du navigateur ;
 * - desktop-manual : ordinateur sans invite disponible.
 * @param {{ standalone: boolean, hasPrompt: boolean, platform: ReturnType<typeof detectPlatform> }} input
 * @returns {'installed'|'prompt'|'ios-safari'|'ios-other'|'android-manual'|'desktop-manual'}
 */
export function getInstallState({ standalone, hasPrompt, platform }) {
  if (standalone) return 'installed';
  if (hasPrompt) return 'prompt';
  if (platform.isIOS) return platform.isIOSSafari ? 'ios-safari' : 'ios-other';
  if (platform.isAndroid) return 'android-manual';
  return 'desktop-manual';
}

/**
 * @param {{ matchMedia?: (q: string) => { matches: boolean }, navigator?: { standalone?: boolean } }} win
 * @returns {boolean}
 */
export function isStandalone(win) {
  if (!win) return false;
  if (win.navigator?.standalone === true) return true;
  try {
    return Boolean(win.matchMedia?.('(display-mode: standalone)').matches);
  } catch {
    return false;
  }
}

/**
 * @param {string | null | undefined} raw
 * @returns {{ neverAsk: boolean, lastShownAt: number | null }}
 */
export function parseInvitePrefs(raw) {
  try {
    const data = raw ? JSON.parse(raw) : null;
    return {
      neverAsk: data?.neverAsk === true,
      lastShownAt: Number.isFinite(data?.lastShownAt) ? data.lastShownAt : null,
    };
  } catch {
    return { neverAsk: false, lastShownAt: null };
  }
}

/**
 * L'invitation s'affiche au premier lancement, puis au plus une fois par
 * semaine, jamais après « Ne plus me le proposer » ni une fois l'app installée.
 * Sur ordinateur sans invite du navigateur, la page d'accueil d'ordinateur suffit.
 * @param {{ state: string, prefs: { neverAsk: boolean, lastShownAt: number | null }, now: number }} input
 * @returns {boolean}
 */
export function shouldShowInvite({ state, prefs, now }) {
  if (prefs.neverAsk) return false;
  if (state === 'installed' || state === 'desktop-manual') return false;
  if (prefs.lastShownAt === null) return true;
  return now - prefs.lastShownAt >= INVITE_INTERVAL_MS;
}
