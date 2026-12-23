import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Colors } from '../../constants/theme';
import { REPORT_REASONS, REPORT_TEXT_MAX } from '../../services';
import { modalStyles } from '../common/modalStyles';

// ─── ReportModal ──────────────────────────────────────────────────────────────
// Signalement d'un compte : un motif obligatoire, un détail facultatif.
//
// Props : visible, pseudo, sending, onSend(reason, text), onClose

export default function ReportModal({ visible, pseudo, sending, onSend, onClose }) {
  const [reason, setReason] = useState(null);
  const [text, setText] = useState('');

  useEffect(() => {
    if (visible) { setReason(null); setText(''); }
  }, [visible]);

  const disabled = !reason || sending;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView style={modalStyles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[modalStyles.card, s.card]}>
          <ScrollView style={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={s.title} accessibilityRole="header">Signaler {pseudo}</Text>
            <Text style={s.body}>Cette personne ne sera pas prévenue. Choisis un motif.</Text>

            <View accessibilityRole="radiogroup" accessibilityLabel="Motif">
              {REPORT_REASONS.map(({ id, label }) => {
                const selected = reason === id;
                return (
                  <TouchableOpacity
                    key={id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    style={[s.reason, selected && s.reasonOn]}
                    onPress={() => setReason(id)}
                    activeOpacity={0.8}
                  >
                    <Text style={[s.reasonTxt, selected && s.reasonTxtOn]}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              style={s.input}
              value={text}
              onChangeText={setText}
              maxLength={REPORT_TEXT_MAX}
              multiline
              placeholder="Détail (facultatif)"
              placeholderTextColor={Colors.textMuted}
              accessibilityLabel="Détail, facultatif"
            />
            <Text style={s.count}>{text.length}/{REPORT_TEXT_MAX}</Text>
          </ScrollView>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ disabled }}
            style={[s.send, disabled && s.sendOff]}
            onPress={() => onSend(reason, text)}
            disabled={disabled}
            activeOpacity={0.85}
          >
            <Text style={[s.sendTxt, disabled && s.sendTxtOff]}>{sending ? 'Envoi…' : 'Envoyer'}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" style={s.cancel} onPress={onClose} activeOpacity={0.75}>
            <Text style={s.cancelTxt}>Annuler</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  card: { padding: 20, maxHeight: '92%', borderColor: Colors.borderSubtle },
  scroll: { width: '100%', flexGrow: 0, flexShrink: 1 },
  title: { color: Colors.textPrimary, fontSize: 18, fontWeight: '800' },
  body: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 14 },
  reason: {
    minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: Colors.borderSubtle,
    justifyContent: 'center', paddingHorizontal: 14, marginBottom: 8,
  },
  reasonOn: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}1A` },
  reasonTxt: { color: Colors.textSecondary, fontSize: 15, fontWeight: '600' },
  reasonTxtOn: { color: Colors.textPrimary },
  input: {
    minHeight: 76, borderRadius: 12, borderWidth: 1, borderColor: Colors.borderSubtle, marginTop: 4,
    color: Colors.textPrimary, fontSize: 16, padding: 12, textAlignVertical: 'top',
  },
  count: { color: Colors.textMuted, fontSize: 12, textAlign: 'right', marginTop: 4, marginBottom: 12 },
  send: { width: '100%', height: 48, borderRadius: 13, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  sendOff: { backgroundColor: 'rgba(255,255,255,0.06)' },
  sendTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
  sendTxtOff: { color: Colors.textMuted },
  cancel: { width: '100%', height: 44, marginTop: 4, alignItems: 'center', justifyContent: 'center' },
  cancelTxt: { color: Colors.textMuted, fontSize: 14, fontWeight: '500' },
});
