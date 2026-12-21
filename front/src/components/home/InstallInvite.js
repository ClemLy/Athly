import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/theme';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { INVITE_STORAGE_KEY, parseInvitePrefs, shouldShowInvite } from '../../utils/installState';

// Invitation à installer la PWA (#197) : au premier lancement, puis au plus une
// fois par semaine. Réglage propre à l'appareil, pas au compte.

async function savePrefs(prefs) {
  try { await AsyncStorage.setItem(INVITE_STORAGE_KEY, JSON.stringify(prefs)); } catch { /* stockage plein ou privé */ }
}

export default function InstallInvite({ onShowGuide, style }) {
  const { state, promptInstall } = useInstallPrompt();
  const [visible, setVisible] = useState(false);
  const [prefs, setPrefs] = useState(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    let alive = true;
    AsyncStorage.getItem(INVITE_STORAGE_KEY)
      .catch(() => null)
      .then((raw) => {
        if (!alive) return;
        const current = parseInvitePrefs(raw);
        setPrefs(current);
        if (shouldShowInvite({ state, prefs: current, now: Date.now() })) {
          setVisible(true);
          const next = { ...current, lastShownAt: Date.now() };
          setPrefs(next);
          savePrefs(next);
        }
      });
    return () => { alive = false; };
  // L'état est lu une fois au montage : l'invitation ne doit pas surgir en cours d'usage.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible || state === 'installed') return null;

  const later = () => setVisible(false);
  const never = () => {
    setVisible(false);
    savePrefs({ ...(prefs || {}), neverAsk: true });
  };
  const install = async () => {
    if (state === 'prompt') {
      const outcome = await promptInstall();
      if (outcome !== 'unavailable') { setVisible(false); return; }
    }
    setVisible(false);
    onShowGuide?.();
  };

  return (
    <View style={[s.card, style]}>
      <View style={s.head}>
        <Ionicons name="phone-portrait-outline" size={20} color={Colors.primary} accessibilityElementsHidden importantForAccessibility="no" />
        <Text style={s.title}>Installe Athly sur ton écran d'accueil</Text>
      </View>
      <Text style={s.body}>
        {state === 'ios-other'
          ? 'Pour l\'installer, ouvre cette page dans Safari. On t\'explique comment.'
          : 'Tu l\'ouvriras en un geste, en plein écran, comme une autre application.'}
      </Text>
      <View style={s.actions}>
        <TouchableOpacity style={s.primary} onPress={install} accessibilityRole="button" activeOpacity={0.85}>
          <Text style={s.primaryTxt}>{state === 'prompt' ? 'Installer' : 'Voir comment'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.secondary} onPress={later} accessibilityRole="button" activeOpacity={0.7}>
          <Text style={s.secondaryTxt}>Plus tard</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity style={s.never} onPress={never} accessibilityRole="button" activeOpacity={0.7}>
        <Text style={s.neverTxt}>Ne plus me le proposer</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: Colors.cardDeep, borderRadius: 18, borderWidth: 1, borderColor: Colors.separator,
    padding: 16, gap: 8,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },
  body: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  primary: {
    flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  primaryTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
  secondary: {
    flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: Colors.separator,
    alignItems: 'center', justifyContent: 'center',
  },
  secondaryTxt: { color: Colors.textPrimary, fontSize: 15, fontWeight: '600' },
  never: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  neverTxt: { color: Colors.textSecondary, fontSize: 13.5, textDecorationLine: 'underline' },
});
