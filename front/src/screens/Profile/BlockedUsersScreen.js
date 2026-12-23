import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Colors } from '../../constants/theme';
import { ConfirmModal } from '../../components/common';
import { SkeletonRows } from '../../components/common/Skeleton';
import { getBlockedUsers, unblockUser } from '../../services';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../utils/errorMessages';

// ─── Comptes bloqués (#86) ────────────────────────────────────────────────────

export default function BlockedUsersScreen() {
  const { showToast } = useToast();
  const [blocks, setBlocks] = useState(null); // null : chargement
  const [error, setError] = useState('');
  const [target, setTarget] = useState(null);

  const load = useCallback(async () => {
    try {
      setBlocks((await getBlockedUsers()).blocks ?? []);
      setError('');
    } catch (e) {
      if (!e.isSessionExpired) setError(getErrorMessage(e, 'La liste ne peut pas être affichée pour le moment.'));
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const confirm = async () => {
    const { user } = target;
    setTarget(null);
    try {
      await unblockUser(user._id);
      showToast('Compte débloqué.', 'success');
      load();
    } catch (e) {
      if (!e.isSessionExpired) showToast(getErrorMessage(e, "L'action n'a pas abouti. Réessaie dans un instant."), 'error');
    }
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Text style={s.intro}>
        Un compte bloqué ne peut plus te trouver, t'inviter ni te secouer, et toi non plus. Il n'est pas prévenu.
        Débloquer ne rétablit pas l'amitié.
      </Text>

      {error ? (
        <View style={s.card}>
          <Text style={s.empty}>{error}</Text>
          <TouchableOpacity accessibilityRole="button" style={s.retry} onPress={load} activeOpacity={0.8}>
            <Text style={s.action}>Réessayer</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {!error && blocks === null ? <SkeletonRows count={3} /> : null}
      {!error && blocks?.length === 0 ? (
        <View style={s.card}><Text style={s.empty}>Tu n'as bloqué personne.</Text></View>
      ) : null}
      {!error && blocks?.length > 0 ? (
        <View style={s.card}>
          {blocks.map((b, i) => (
            <View key={b.user._id} style={[s.row, i > 0 && s.rowSep]}>
              <View style={s.names}>
                <Text style={s.pseudo} numberOfLines={1}>{b.user.pseudo}</Text>
                {b.user.discriminator ? <Text style={s.tag}>#{b.user.discriminator}</Text> : null}
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Débloquer ${b.user.pseudo}`}
                style={s.btn}
                onPress={() => setTarget(b)}
                activeOpacity={0.8}
              >
                <Text style={s.action}>Débloquer</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : null}

      <ConfirmModal
        visible={!!target}
        icon="person-outline"
        title={`Débloquer ${target?.user.pseudo ?? ''} ?`}
        body="Vous pourrez de nouveau vous trouver et vous inviter. Votre amitié ne revient pas : il faudra une nouvelle demande."
        confirmLabel="Débloquer"
        onConfirm={confirm}
        onCancel={() => setTarget(null)}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bgAbyss },
  content: { padding: 20, paddingBottom: 40 },
  intro: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20, marginBottom: 18 },
  card: { backgroundColor: Colors.cardDeep, borderRadius: 16, borderWidth: 1, borderColor: Colors.borderSubtle, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, gap: 12 },
  rowSep: { borderTopWidth: 1, borderTopColor: Colors.borderSubtle },
  names: { flex: 1, minWidth: 0 },
  pseudo: { color: Colors.textPrimary, fontSize: 15.5, fontWeight: '700' },
  tag: { color: Colors.textMuted, fontSize: 13, marginTop: 1 },
  btn: { minHeight: 44, justifyContent: 'center', paddingLeft: 8 },
  action: { color: Colors.primary, fontSize: 14.5, fontWeight: '700' },
  empty: { color: Colors.textSecondary, fontSize: 14.5, lineHeight: 21, paddingVertical: 18 },
  retry: { minHeight: 44, justifyContent: 'center', marginBottom: 6 },
});
