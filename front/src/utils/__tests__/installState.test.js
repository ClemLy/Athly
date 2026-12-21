const {
  detectPlatform,
  getInstallState,
  isStandalone,
  parseInvitePrefs,
  shouldShowInvite,
  INVITE_INTERVAL_MS,
} = require('../installState');

const UA = {
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1',
  iphoneInstagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 337.0.0.0',
  iphoneFacebook: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0]',
  ipadDesktopMode: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  macChrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
};

describe('detectPlatform', () => {
  it('reconnaît Safari sur iPhone', () => {
    expect(detectPlatform(UA.iphoneSafari)).toEqual({ isIOS: true, isAndroid: false, isIOSSafari: true });
  });

  it('distingue les autres navigateurs de l\'iPhone et les navigateurs intégrés', () => {
    expect(detectPlatform(UA.iphoneChrome).isIOSSafari).toBe(false);
    expect(detectPlatform(UA.iphoneInstagram).isIOSSafari).toBe(false);
    expect(detectPlatform(UA.iphoneFacebook).isIOSSafari).toBe(false);
    expect(detectPlatform(UA.iphoneInstagram).isIOS).toBe(true);
  });

  it('reconnaît un iPad qui se présente comme un Mac', () => {
    expect(detectPlatform(UA.ipadDesktopMode, { platform: 'MacIntel', maxTouchPoints: 5 }))
      .toEqual({ isIOS: true, isAndroid: false, isIOSSafari: true });
    expect(detectPlatform(UA.ipadDesktopMode, { platform: 'MacIntel', maxTouchPoints: 0 }).isIOS).toBe(false);
  });

  it('reconnaît Android et l\'ordinateur', () => {
    expect(detectPlatform(UA.android)).toEqual({ isIOS: false, isAndroid: true, isIOSSafari: false });
    expect(detectPlatform(UA.macChrome)).toEqual({ isIOS: false, isAndroid: false, isIOSSafari: false });
  });
});

describe('getInstallState', () => {
  const ios = detectPlatform(UA.iphoneSafari);
  const iosOther = detectPlatform(UA.iphoneInstagram);
  const android = detectPlatform(UA.android);
  const desktop = detectPlatform(UA.macChrome);

  it('le mode autonome l\'emporte sur tout le reste', () => {
    expect(getInstallState({ standalone: true, hasPrompt: true, platform: android })).toBe('installed');
    expect(getInstallState({ standalone: true, hasPrompt: false, platform: ios })).toBe('installed');
  });

  it('propose l\'invite du navigateur quand elle existe', () => {
    expect(getInstallState({ standalone: false, hasPrompt: true, platform: android })).toBe('prompt');
    expect(getInstallState({ standalone: false, hasPrompt: true, platform: desktop })).toBe('prompt');
  });

  it('donne le bon guide sans invite', () => {
    expect(getInstallState({ standalone: false, hasPrompt: false, platform: ios })).toBe('ios-safari');
    expect(getInstallState({ standalone: false, hasPrompt: false, platform: iosOther })).toBe('ios-other');
    expect(getInstallState({ standalone: false, hasPrompt: false, platform: android })).toBe('android-manual');
    expect(getInstallState({ standalone: false, hasPrompt: false, platform: desktop })).toBe('desktop-manual');
  });
});

describe('isStandalone', () => {
  const media = (matches) => () => ({ matches });

  it('lit le mode d\'affichage et la propriété de Safari', () => {
    expect(isStandalone({ matchMedia: media(true), navigator: {} })).toBe(true);
    expect(isStandalone({ matchMedia: media(false), navigator: { standalone: true } })).toBe(true);
    expect(isStandalone({ matchMedia: media(false), navigator: {} })).toBe(false);
    expect(isStandalone(undefined)).toBe(false);
  });
});

describe('parseInvitePrefs', () => {
  it('rend des valeurs par défaut pour un contenu absent ou abîmé', () => {
    expect(parseInvitePrefs(null)).toEqual({ neverAsk: false, lastShownAt: null });
    expect(parseInvitePrefs('{pas du json')).toEqual({ neverAsk: false, lastShownAt: null });
    expect(parseInvitePrefs('{"neverAsk":"oui","lastShownAt":"hier"}')).toEqual({ neverAsk: false, lastShownAt: null });
  });

  it('relit ce qui a été enregistré', () => {
    expect(parseInvitePrefs('{"neverAsk":true,"lastShownAt":1000}')).toEqual({ neverAsk: true, lastShownAt: 1000 });
  });
});

describe('shouldShowInvite', () => {
  const now = 1_800_000_000_000;
  const fresh = { neverAsk: false, lastShownAt: null };

  it('s\'affiche au premier lancement sur téléphone', () => {
    expect(shouldShowInvite({ state: 'ios-safari', prefs: fresh, now })).toBe(true);
    expect(shouldShowInvite({ state: 'ios-other', prefs: fresh, now })).toBe(true);
    expect(shouldShowInvite({ state: 'android-manual', prefs: fresh, now })).toBe(true);
    expect(shouldShowInvite({ state: 'prompt', prefs: fresh, now })).toBe(true);
  });

  it('ne revient pas avant une semaine', () => {
    const prefs = { neverAsk: false, lastShownAt: now - INVITE_INTERVAL_MS + 60_000 };
    expect(shouldShowInvite({ state: 'ios-safari', prefs, now })).toBe(false);
  });

  it('revient après une semaine', () => {
    const prefs = { neverAsk: false, lastShownAt: now - INVITE_INTERVAL_MS };
    expect(shouldShowInvite({ state: 'ios-safari', prefs, now })).toBe(true);
  });

  it('ne revient jamais après « Ne plus me le proposer »', () => {
    const prefs = { neverAsk: true, lastShownAt: now - 10 * INVITE_INTERVAL_MS };
    expect(shouldShowInvite({ state: 'prompt', prefs, now })).toBe(false);
  });

  it('ne s\'affiche pas une fois installée ni sur ordinateur sans invite', () => {
    expect(shouldShowInvite({ state: 'installed', prefs: fresh, now })).toBe(false);
    expect(shouldShowInvite({ state: 'desktop-manual', prefs: fresh, now })).toBe(false);
  });
});
