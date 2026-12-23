import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, ActivityIndicator, Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/theme';
import { useToast } from '../../context/ToastContext';
import { getRank, xpToLevel } from '../../services';
import { getFriendProfile, getMyGroup, shakeMember, removeFriend } from '../../services';
import { ConfirmModal } from '../../components/common';
import { RARITY_META } from '../../services';

import HeroLevelCard        from '../../components/profile/HeroLevelCard';
import StreakBadge          from '../../components/profile/StreakBadge';
import EmberParticles       from '../../components/profile/EmberParticles';
import AchievementShowcase  from '../../components/profile/AchievementShowcase';
import FriendShowcaseGrid   from '../../components/profile/FriendShowcaseGrid';
import PersonalRecordsList  from '../../components/profile/PersonalRecordsList';
import ProfileSkeleton      from '../../components/profile/ProfileSkeleton';
import { resolveExerciseMeta } from '../../data/majorExercises';
import { getFriendshipTitle } from '../../data/friendshipTitles';
import BlockReportSheet from '../../components/social/BlockReportSheet';
import { getErrorMessage } from '../../utils/errorMessages';

// ─── FriendProfileScreen ──────────────────────────────────────────────────────
// Profil public d'un ami (Brique III) : miroir en lecture seule de notre propre
// ProfileScreen — même hero card (avec le cadre équipé de l'ami), même jauge
// d'XP/niveau/rang, mêmes stats globales, et la vitrine complète des trophées
// backend V2. Aucune action personnelle (Sac, Modifier le profil) : uniquement
// des actions sociales légitimes (Secouer si coéquipier, statut d'amitié).
//
// Le backend refuse (403) si la relation n'est pas acceptée.

function buildBgGradient(isGod, isLegend, isElite) {
  if (isGod)    return ['#0A0800', '#100D02', Colors.bgAbyss, '#08080E'];
  if (isLegend) return [Colors.bgAbyss, '#0C0816', '#0D0A1A', Colors.bgAbyss];
  if (isElite)  return [Colors.bgAbyss, '#0A0A18', '#0D0D1C', Colors.bgAbyss];
  return [Colors.bgAbyss, '#09090F', Colors.bgAbyss];
}

export default function FriendProfileScreen({ route, navigation }) {
  const { friendId, pseudo, friendshipId } = route.params ?? {};
  const [removeVisible, setRemoveVisible] = useState(false);
  const [moderated, setModerated] = useState(null); // compte visé par le menu Signaler / Bloquer
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();

  const [profile, setProfile]   = useState(null);
  const [loading, setLoading]   = useState(true);
  const [sharedGroup, setSharedGroup] = useState(null); // groupe où l'ami et moi sommes tous deux membres
  const [shaking, setShaking]   = useState(false);

  const opacity = useRef(new Animated.Value(0)).current;

  const load = useCallback(async () => {
    try {
      const [profileRes, groupRes] = await Promise.all([
        getFriendProfile(friendId),
        getMyGroup().catch(() => null),
      ]);
      setProfile(profileRes.profile);

      const group = groupRes?.group;
      const isSharedGroup = group?.members?.some((m) => m._id === friendId);
      setSharedGroup(isSharedGroup ? group : null);

      Animated.timing(opacity, { toValue: 1, duration: 280, useNativeDriver: true }).start();
    } catch (error) {
      if (!error.isSessionExpired) {
        showToast(getErrorMessage(error, 'Ce profil ne peut pas être affiché pour le moment.'), 'error');
      }
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friendId]);

  useEffect(() => { load(); }, [load]);

  const alreadyShakenToday = (sharedGroup?.shakenTodayByMe ?? []).includes(friendId);

  const handleShake = async () => {
    if (shaking || !sharedGroup || alreadyShakenToday) return;
    setShaking(true);
    try {
      const res = await shakeMember(sharedGroup._id, friendId);
      showToast(res.message || `${pseudo} a été secoué !`, 'success');
      await load();
    } catch (error) {
      if (!error.isSessionExpired) showToast(getErrorMessage(error, 'L\'action n\'a pas abouti. Réessaie dans un instant.'), 'error');
    } finally {
      setShaking(false);
    }
  };

  // Records mis en avant par l'ami — même forme que PersonalRecordsList
  // utilisée sur son propre profil (ProfileScreen.js), pour un rendu
  // identique plutôt qu'une liste texte séparée.
  const records = useMemo(() => {
    if (!profile) return [];
    return (profile.records || []).map((r) => {
      const meta = resolveExerciseMeta(r.exercice);
      return {
        name: r.exercice,
        group: meta.group,
        icon: meta.icon,
        prWeight: r.maxPoids,
        prEstimate1RM: Math.round(r.maxPoids * (1 + r.maxReps / 30) * 10) / 10,
        hasData: true,
        subtitle: `${r.maxReps} reps max`,
      };
    });
  }, [profile]);

  const level = useMemo(() => xpToLevel(profile?.user?.xp ?? 0).level, [profile]);
  const rank  = useMemo(() => getRank(level), [level]);
  const friendshipTitle = useMemo(() => getFriendshipTitle(profile?.friendshipLevel), [profile]);
  const isElite  = level >= 91;
  const isLegend = level >= 171;
  const isGod    = level >= 200;
  const bgColors = buildBgGradient(isGod, isLegend, isElite);
  const topPad   = insets.top + 16;

  if (loading) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
        <LinearGradient colors={buildBgGradient(false, false, false)} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={[styles.scrollContent, { paddingTop: topPad }]}>
          <ProfileSkeleton
            tiles={2}
            header={(
              <View style={styles.header}>
                <TouchableOpacity
                  accessibilityLabel="Retour"
                  accessibilityRole="button"
                  style={styles.backBtn}
                  onPress={() => navigation.goBack()}
                  activeOpacity={0.75}
                >
                  <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
                  {pseudo ? `Profil de ${pseudo}` : 'Profil'}
                </Text>
              </View>
            )}
          />
        </View>
      </View>
    );
  }

  if (!profile) return null;

  const equippedFrame = profile.user.equippedFrame || { shapeId: 'circle', colorId: 'none' };

  // Vitrine : IDs mis en avant résolus en entrées complètes du catalogue unifié
  const showcasedEntries = (profile.showcasedAchievements || [])
    .map((id) => (profile.achievements || []).find((a) => a.id === id))
    .filter(Boolean);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <LinearGradient colors={bgColors} style={StyleSheet.absoluteFill} pointerEvents="none" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingTop: topPad }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity }}>

          {/* ── En-tête : retour dans le flux (ne chevauche plus la carte) ── */}
          <View style={styles.header}>
            <TouchableOpacity
              accessibilityLabel="Retour"
              accessibilityRole="button"
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.75}
            >
              <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
              Profil de {profile.user.pseudo}
            </Text>
          </View>

          {/* ── Hero Level Card (cadre équipé de l'ami) ── */}
          <View style={styles.heroWrapper}>
            <HeroLevelCard
              name={profile.user.pseudo}
              initial={(profile.user.pseudo ?? '?').charAt(0).toUpperCase()}
              totalXP={profile.user.xp}
              totalSessions={profile.stats.totalSessions}
              totalActiveDays={profile.stats.totalActiveDays}
              shapeId={equippedFrame.shapeId}
              colorId={equippedFrame.colorId}
              titleLabel={profile.equippedTitleInfo?.label}
              titleId={profile.equippedTitleInfo?.id}
              titleColor={profile.equippedTitleInfo ? (RARITY_META[profile.equippedTitleInfo.rarity]?.text || RARITY_META[profile.equippedTitleInfo.rarity]?.color) : undefined}
            />
            <EmberParticles
              visible={isLegend}
              color={isGod ? Colors.gold : Colors.legendAccent}
            />
          </View>

          {/* ── Streak ── */}
          {profile.stats.streak > 0 && (
            <View style={styles.streakWrap}>
              <StreakBadge streak={profile.stats.streak} />
            </View>
          )}

          {/* ── Statut d'amitié ── */}
          <View style={styles.friendshipCard} accessible accessibilityLabel={`Niveau d'amitié ${profile.friendshipLevel} sur 5, ${friendshipTitle.label}, ${profile.friendshipXp} XP d'amitié`}>
            <View style={styles.friendshipHearts}>
              {Array.from({ length: 5 }, (_, i) => (
                <Ionicons
                  key={i}
                  name={i < profile.friendshipLevel ? 'heart' : 'heart-outline'}
                  size={14}
                  color={i < profile.friendshipLevel ? '#FF4D6D' : Colors.textMuted}
                />
              ))}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.friendshipLevel}>
                {friendshipTitle.label}
                {profile.friendshipLevel === 5 ? ' · Lien de Sang' : ''}
              </Text>
              <Text style={styles.friendshipXp}>
                Amitié niveau {profile.friendshipLevel} sur 5 · {profile.friendshipXp} XP
              </Text>
            </View>
          </View>

          {/* ── Action sociale : Secouer (uniquement si coéquipier de streak) ── */}
          {sharedGroup && (
            <TouchableOpacity accessibilityRole="button"
              style={[styles.shakeBanner, alreadyShakenToday && styles.shakeBannerDisabled]}
              onPress={handleShake}
              disabled={shaking || alreadyShakenToday}
              activeOpacity={alreadyShakenToday ? 1 : 0.85}
            >
              <View style={styles.shakeIconBox}>
                {shaking
                  ? <ActivityIndicator size="small" color={Colors.primary} />
                  : <Ionicons name="notifications-outline" size={18} color={alreadyShakenToday ? Colors.textMuted : Colors.primary} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.shakeTitle}>
                  {alreadyShakenToday ? 'Déjà secoué aujourd\'hui' : `Secouer ${profile.user.pseudo}`}
                </Text>
                <Text style={styles.shakeSub}>
                  {alreadyShakenToday
                    ? 'Tu pourras recommencer demain.'
                    : 'Envoie-lui un rappel pour sa séance du jour. Vous êtes dans le même groupe.'}
                </Text>
              </View>
              {!alreadyShakenToday && <Ionicons name="chevron-forward" size={16} color={Colors.chevron} />}
            </TouchableOpacity>
          )}

          {/* ── Vitrine : ses trophées mis en avant (mêmes tuiles que son propre profil) ── */}
          {showcasedEntries.length > 0 ? (
            <Section title="Vitrine">
              <FriendShowcaseGrid entries={showcasedEntries} />
            </Section>
          ) : null}

          {/* ── Trophées ── */}
          <Section title="Trophées">
            <GlassCard>
              <AchievementShowcase achievements={profile.achievements} stats={profile.achievementsStats} />
            </GlassCard>
          </Section>

          {/* ── Records personnels (même composant que sur son propre profil) ── */}
          <Section title="Records personnels">
            <View style={styles.recordsCard}>
              <PersonalRecordsList
                records={records}
                emptyLabel={`${profile.user.pseudo} n'a pas encore mis de record en avant`}
              />
            </View>
          </Section>

          {/* ── Retirer (ici plutôt que dans la liste, où il était trop facile à toucher) ── */}
          {friendshipId ? (
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.removeLink}
              onPress={() => setRemoveVisible(true)}
              activeOpacity={0.7}
            >
              <Text style={styles.removeLinkTxt}>Retirer de mes amis</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.removeLink, friendshipId && styles.moderateLink]}
            onPress={() => setModerated(profile.user)}
            activeOpacity={0.7}
          >
            <Text style={styles.moderateLinkTxt}>Signaler ou bloquer</Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </Animated.View>
      </ScrollView>

      <BlockReportSheet user={moderated} onClose={() => setModerated(null)} onBlocked={() => navigation.goBack()} />

      <ConfirmModal
        visible={removeVisible}
        icon="person-remove-outline"
        title={`Retirer ${profile.user.pseudo} ?`}
        body={`${profile.user.pseudo} ne fera plus partie de tes amis et votre niveau d'amitié sera perdu. Vous pourrez vous réajouter plus tard.`}
        confirmLabel="Retirer"
        cancelLabel="Annuler"
        destructive
        onConfirm={async () => {
          setRemoveVisible(false);
          try {
            await removeFriend(friendshipId);
            showToast(`${profile.user.pseudo} a été retiré de tes amis.`, 'success');
            navigation.goBack();
          } catch (error) {
            if (!error.isSessionExpired) showToast(getErrorMessage(error, "L'action n'a pas abouti. Réessaie dans un instant."), 'error');
          }
        }}
        onCancel={() => setRemoveVisible(false)}
      />
    </View>
  );
}

// ─── Sub-components (miroir de ProfileScreen.js) ──────────────────────────────

function Section({ title, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function GlassCard({ children }) {
  return <View style={styles.glassCard}>{children}</View>;
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: Colors.bgAbyss },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },

  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  headerTitle: { flex: 1, color: Colors.textPrimary, fontSize: 18, fontWeight: '800' },
  backBtn: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.glassBg,
    borderWidth: 1, borderColor: Colors.glassBorder,
  },

  heroWrapper: { position: 'relative' },
  streakWrap:  { marginTop: 10 },

  friendshipCard: {
    flexDirection: 'row-reverse', alignItems: 'center', gap: 12,
    backgroundColor: Colors.glassBg,
    borderWidth: 1, borderColor: Colors.glassBorder,
    borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, marginTop: 12,
  },
  friendshipHearts: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  friendshipLevel:  { color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },
  friendshipXp:     { color: Colors.textSecondary, fontSize: 13, marginTop: 2 },

  shakeBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginTop: 12,
    backgroundColor: `${Colors.primary}10`,
    borderWidth: 1, borderColor: `${Colors.primary}40`,
    borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14,
  },
  shakeBannerDisabled: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderColor: Colors.borderSubtle,
  },
  shakeIconBox: {
    width: 36, height: 36, borderRadius: 11,
    backgroundColor: `${Colors.primary}1F`,
    justifyContent: 'center', alignItems: 'center',
  },
  shakeTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },
  shakeSub:   { color: Colors.textSecondary, fontSize: 13, lineHeight: 18, marginTop: 2 },

  section: { marginTop: 26 },
  removeLink: { alignSelf: 'center', marginTop: 28, paddingVertical: 12, paddingHorizontal: 20 },
  moderateLink: { marginTop: 4 },
  moderateLinkTxt: { color: Colors.textSecondary, fontSize: 14.5, fontWeight: '700' },
  removeLinkTxt: { color: Colors.error, fontSize: 14.5, fontWeight: '700' },
  sectionTitle: {
    color: Colors.textPrimary, fontSize: 12, fontWeight: '800',
    letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 12,
  },
  glassCard: {
    backgroundColor: Colors.glassBg,
    borderWidth: 1, borderColor: Colors.glassBorder,
    borderRadius: 18, padding: 14, overflow: 'hidden',
  },
  recordsCard: {
    borderWidth: 1, borderColor: Colors.glassBorder,
    borderRadius: 18, overflow: 'hidden',
  },

});
