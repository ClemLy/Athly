import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { detectPlatform, getInstallState, isStandalone } from '../utils/installState';

const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';

function readState() {
  if (!isWeb) return 'installed';
  return getInstallState({
    standalone: isStandalone(window),
    hasPrompt: Boolean(window.__athlyInstallPrompt),
    platform: detectPlatform(window.navigator?.userAgent, {
      platform: window.navigator?.platform,
      maxTouchPoints: window.navigator?.maxTouchPoints,
    }),
  });
}

// L'invite du navigateur est capturée dans public/register-sw.js, avant le
// chargement de l'app. Elle ne sert qu'une fois : le navigateur en renvoie une
// nouvelle plus tard si l'utilisateur la refuse.
export function useInstallPrompt() {
  const [state, setState] = useState(readState);

  useEffect(() => {
    if (!isWeb) return undefined;
    const update = () => setState(readState());
    window.addEventListener('athly:installprompt', update);
    window.addEventListener('athly:appinstalled', update);
    const mq = window.matchMedia?.('(display-mode: standalone)');
    mq?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('athly:installprompt', update);
      window.removeEventListener('athly:appinstalled', update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);

  /** @returns {Promise<'accepted'|'dismissed'|'unavailable'>} */
  const promptInstall = useCallback(async () => {
    const event = isWeb ? window.__athlyInstallPrompt : null;
    if (!event) return 'unavailable';
    window.__athlyInstallPrompt = null;
    try {
      await event.prompt();
      const choice = await event.userChoice;
      return choice?.outcome === 'accepted' ? 'accepted' : 'dismissed';
    } catch {
      return 'unavailable';
    } finally {
      setState(readState());
    }
  }, []);

  return { state, promptInstall, isWeb };
}
