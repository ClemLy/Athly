import React, { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/theme';
import { subscribeSlowRequests } from '../../api/api';
import { WindowInsetsContext } from '../../hooks/useWindowInsets';

// ─── Bandeau d'état de connexion ──────────────────────────────────────────────
// Le bandeau prend sa place en haut de la page et l'application occupe le reste :
// posé par-dessus, il cachait les boutons de la séance (#232).
// Deux situations expliquées en clair, sans bloquer l'écran :
//  - hors ligne : l'app continue de fonctionner, les séances restent sur le téléphone ;
//  - serveur lent : il se réveille (hébergement gratuit), quelques secondes de patience.

function useOnline() {
  const [online, setOnline] = useState(
    Platform.OS !== 'web' || typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

export default function ConnectionBanner({ children }) {
  const insets = useSafeAreaInsets();
  const online = useOnline();
  const [slow, setSlow] = useState(false);

  useEffect(() => subscribeSlowRequests(setSlow), []);

  let message = null;
  if (!online) message = 'Hors ligne : tes séances restent sur ton téléphone.';
  else if (slow) message = 'Le serveur démarre, encore quelques secondes.';

  const shown = message !== null;
  const screenInsets = useMemo(() => (shown ? { ...insets, top: 0 } : insets), [shown, insets]);

  return (
    <View style={s.root}>
      {shown && (
        <View
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          style={[s.bar, { paddingTop: insets.top + 6 }]}
        >
          <Text style={s.txt}>{message}</Text>
        </View>
      )}
      <View style={s.content}>
        <WindowInsetsContext.Provider value={insets}>
          <SafeAreaInsetsContext.Provider value={screenInsets}>
            {children}
          </SafeAreaInsetsContext.Provider>
        </WindowInsetsContext.Provider>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1, minHeight: 0 },
  bar: {
    paddingBottom: 6,
    paddingHorizontal: 12,
    backgroundColor: Colors.modalBg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.separator,
  },
  txt: { color: Colors.textSecondary, fontSize: 12.5, fontWeight: '600', lineHeight: 17, textAlign: 'center' },
});
