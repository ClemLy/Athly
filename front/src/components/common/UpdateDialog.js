import React, { useEffect, useState } from 'react';
import { Image, Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors } from '../../constants/theme';
import { useToast } from '../../context/ToastContext';
import { useAppUpdate } from '../../hooks/useAppUpdate';
import { getUpdateDialog } from '../../utils/updateState';
import { modalStyles } from './modalStyles';

const LOGO = require('../../../assets/logo-orange.png');

// ─── Fenêtre de mise à jour (#198, #223) ──────────────────────────────────────
// Jamais affichée entre le début d'une séance et la fermeture de son écran de fin.
// « Plus tard » la ferme jusqu'au prochain lancement ; la mise à jour reste
// disponible dans les réglages.
export default function UpdateDialog() {
  const { banner, apply } = useAppUpdate();
  const { showToast } = useToast();
  const [dismissedKind, setDismissedKind] = useState(null);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (banner.kind === 'updated') showToast('Athly est à jour.', 'success');
  }, [banner.kind, showToast]);

  const dialog = getUpdateDialog(banner, dismissedKind);
  if (Platform.OS !== 'web' || !dialog) return null;

  const close = () => { if (!applying) setDismissedKind(banner.kind); };
  const confirm = () => { setApplying(true); apply(); };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={modalStyles.backdrop}>
        <View style={[modalStyles.card, s.card]} accessibilityLabel={dialog.title}>
          <View style={s.logoWrap}>
            <Image source={LOGO} style={s.logo} resizeMode="contain" accessibilityLabel="Athly" />
          </View>
          <Text style={modalStyles.title} accessibilityRole="header">{dialog.title}</Text>
          <Text style={modalStyles.body}>{dialog.body}</Text>
          <TouchableOpacity
            style={[s.btn, s.confirm, applying && s.disabled]}
            onPress={confirm}
            disabled={applying}
            accessibilityRole="button"
            activeOpacity={0.85}
          >
            <Text style={s.confirmTxt}>{applying ? 'Mise à jour en cours' : dialog.confirmLabel}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={s.btn}
            onPress={close}
            disabled={applying}
            accessibilityRole="button"
            activeOpacity={0.75}
          >
            <Text style={s.laterTxt}>Plus tard</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  // Même fond que l'image du logo, qui n'est pas transparente.
  card: {
    maxWidth: 360, padding: 24, paddingBottom: 12,
    backgroundColor: Colors.backgroundDeep, borderColor: Colors.separator,
  },
  // L'image a de larges marges : on ne garde que le logo.
  logoWrap: { width: 160, height: 82, overflow: 'hidden', alignItems: 'center', marginBottom: 20 },
  logo: { width: 240, height: 160, marginTop: -38 },
  btn: { width: '100%', height: 48, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  confirm: { backgroundColor: Colors.primary, marginBottom: 6 },
  disabled: { opacity: 0.6 },
  confirmTxt: { color: Colors.backgroundDeep, fontSize: 15, fontWeight: '700' },
  laterTxt: { color: Colors.textSecondary, fontSize: 15, fontWeight: '600' },
});
