import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useAppUpdate } from '../../hooks/useAppUpdate';

const TAB_BAR_HEIGHT = 56; // voir navigation/BottomTabs.js
const ABOVE_CONNECTION_BANNER = 56;

const TEXTS = {
  available: 'Une nouvelle version est disponible.',
  deferred: 'Une nouvelle version est disponible. Elle sera proposée à la fin de ta séance.',
  reload: 'Athly a été mise à jour dans une autre fenêtre. Recharge cette page.',
  'reload-deferred': 'Athly a été mise à jour dans une autre fenêtre. Recharge cette page à la fin de ta séance.',
  updated: 'Mise à jour terminée. Athly est à jour.',
};

// ─── Bandeau de mise à jour (#198) ────────────────────────────────────────────
// Non bloquant, sans animation. Pendant une séance, aucun bouton : la nouvelle
// version n'est jamais activée en cours de séance.
export default function UpdateBanner() {
  const insets = useSafeAreaInsets();
  const { userToken } = useAuth();
  const { banner, apply } = useAppUpdate();

  if (Platform.OS !== 'web' || !banner.kind) return null;

  const updated = banner.kind === 'updated';
  const reload = banner.kind === 'reload' || banner.kind === 'reload-deferred';
  return (
    <View
      style={[s.wrap, { bottom: insets.bottom + (userToken ? TAB_BAR_HEIGHT : 0) + ABOVE_CONNECTION_BANNER }]}
      pointerEvents="box-none"
    >
      <View style={s.pill}>
        <Ionicons
          name={updated ? 'checkmark-circle' : reload ? 'refresh-outline' : 'download-outline'}
          size={18}
          color={updated ? Colors.success : Colors.primary}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <Text style={s.txt} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {TEXTS[banner.kind]}
        </Text>
        {banner.canApply ? (
          <TouchableOpacity
            style={s.btn}
            onPress={apply}
            accessibilityRole="button"
            accessibilityLabel={reload ? 'Recharger Athly' : 'Mettre à jour Athly'}
            activeOpacity={0.85}
          >
            <Text style={s.btnTxt}>{reload ? 'Recharger' : 'Mettre à jour'}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center', zIndex: 1000 },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: 440,
    paddingVertical: 10, paddingLeft: 14, paddingRight: 10, borderRadius: 14,
    borderWidth: 1, borderColor: Colors.separator, backgroundColor: Colors.modalBg,
  },
  txt: { flexShrink: 1, color: Colors.textPrimary, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  btn: {
    minHeight: 44, minWidth: 44, paddingHorizontal: 14, borderRadius: 10,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center',
  },
  btnTxt: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
