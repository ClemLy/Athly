import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, Switch, TextInput, ActivityIndicator, Modal, Share, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../../constants/theme';
import { ConfirmModal } from '../../components/common';
import { InfoModal } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { useUser } from '../../context/UserContext';
import { useToast } from '../../context/ToastContext';
import { useSavedWorkouts } from '../../context/SavedWorkoutsContext';
import { useQuests } from '../../context/QuestContext';
import { useCustomExercises } from '../../context/CustomExercisesContext';
import { deleteAccount, deleteHealthData, exportMyData, registerPushToken } from '../../services';
import { purgeApiCache } from '../../api/api';
import { useWorkoutLogs } from '../../context/WorkoutLogsContext';
import {
  xpToLevel, xpForLevel, computeStreak,
  debugAddXP, debugSetLevel, debugAddSessions,
  debugSimulateReps, debugSetStreak, debugClearDebugLogs,
  debugResetDailyXP,
} from '../../services';
import { PROFILE_THEMES, isThemeLocked } from '../../data/profileThemes';
import { TROPHY_CATALOG, TROPHY_CATEGORIES, ULTIMATE_TROPHY, evaluateTrophies } from '../../data/trophyCatalog';
import { COLLECTION_CATEGORY, BACKEND_CATEGORY_MAP } from '../../data/backendTrophyCategories';
import { getAchievements } from '../../services';
import { normalizeAchievement } from '../../components/profile/AchievementShowcase';
import { TrophyIcon } from '../../components/profile/TrophySlot';
import { useDevSettings } from '../../hooks';
import { useFocusEffect } from '@react-navigation/native';
import TutorialOverlay from '../../components/tutorial/TutorialOverlay';
import { useTutorial, useTutorialTarget } from '../../context/TutorialContext';
import { TUTORIAL_CHAPTERS } from '../../data/tutorialChapters';
import {
  requestNotificationPermissions,
  fireTestNotification,
  scheduleDailyReminder,
  cancelDailyReminder,
} from '../../services';
import {
  syncBackendLevel, giveChests, generateMockSocial, giveAllItems,
  simulateChestsOpened, simulateReferral, simulateBirthday,
  simulateGroup, simulateActivityEvent, simulateStreakBreak, simulateShakeSelf,
  simulateSearchableFriend, simulateLobbyInvite, giveAllTitles,
} from '../../services';
import { saveJsonFile } from '../../utils/saveJsonFile';
import { getErrorMessage } from '../../utils/errorMessages';
import { DEV_TOOLS_ENABLED } from '../../constants/devTools';
import { triggerTestError } from '../../services/errorReporting';
import { FEATURES } from '../../constants/features';
import { expo as expoConfig } from '../../../app.json';
import { clearAccountScope } from '../../services/accountScope.service';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { useAppUpdate } from '../../hooks/useAppUpdate';
import { checkResultMessage, formatVersion } from '../../utils/updateState';

const UNIT_WEIGHT_KEY   = 'athly:unit:weight:v1';
const UNIT_DIST_KEY     = 'athly:unit:distance:v1';
const NOTIF_ENABLED_KEY = 'athly:notif:enabled:v1';

const GRP_BG   = 'rgba(255,255,255,0.05)';
const GRP_BDR  = 'rgba(255,255,255,0.09)';
const SEP      = 'rgba(255,255,255,0.07)';
const GOLD_BG  = 'rgba(255,215,0,0.06)';
const GOLD_BDR = 'rgba(255,215,0,0.22)';

// ─── Tap trigger to reveal dev section : 20 taps ─────────────────────────────
const DEV_TAP_TARGET = 20;

export default function SettingsScreen({ navigation }) {
  const { signOut }                       = useAuth();
  const { user, setUser, refetch: refetchUser } = useUser();
  const { showToast }                     = useToast();
  const { state: installState }           = useInstallPrompt();
  const { banner: updateBanner, workoutActive, check: checkUpdate, apply: applyUpdate, runningBuild } = useAppUpdate();
  const [updateMsg, setUpdateMsg] = useState('');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const { totalXP, sessionLogs, activityLogs, refresh, clearAll: clearWorkoutLogs } = useWorkoutLogs();
  const { clearAll: clearSavedWorkouts }  = useSavedWorkouts();
  const { clearAll: clearQuests }         = useQuests();
  const { clearAll: clearCustomExercises} = useCustomExercises();

  // ─── Tutorial ──────────────────────────────────────────────────────────────
  const {
    pendingChapterId, activeChapterId, activeStep, stepIndex,
    startChapter, resetTutorial, hasCompleted,
    justCompleted, clearJustCompleted,
    registerScrollRef, registerRemeasure,
  } = useTutorial();

  const [welcomeModal, setWelcomeModal] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);

  React.useEffect(() => {
    if (justCompleted) {
      setWelcomeModal(true);
      clearJustCompleted();
    }
  }, [justCompleted, clearJustCompleted]);
  const { ref: themesRef, onLayout: onThemesLayout, remeasure: rThemes } = useTutorialTarget('settings_themes');

  const scrollRef = useRef(null);

  // Enregistre le ScrollView pour que scrollY: 200 de l'étape settings_themes
  // fasse défiler jusqu'à la grille de thèmes avant la mesure.
  useEffect(() => {
    registerScrollRef('settings', scrollRef);
    registerRemeasure('settings', () => setTimeout(() => rThemes(), 50));
  }, [registerScrollRef, registerRemeasure, rThemes]);

  // Auto-scroll quand l'étape settings change
  useEffect(() => {
    if (activeChapterId !== 'settings' || !activeStep || activeStep.scrollY == null) return;
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ y: activeStep.scrollY, animated: true });
      setTimeout(() => rThemes(), 350);
    }
  }, [activeChapterId, stepIndex]);

  useFocusEffect(
    useCallback(() => {
      if (pendingChapterId === 'settings') {
        const t = setTimeout(() => startChapter('settings'), 400);
        return () => clearTimeout(t);
      }
    }, [pendingChapterId, startChapter]),
  );


  const handleReplayFull = useCallback(async () => {
    await resetTutorial();
    navigation.navigate('Accueil');
    setTimeout(() => startChapter('dashboard'), 500);
  }, [resetTutorial, navigation, startChapter]);

  const handleReplayChapter = useCallback((chapter) => {
    // Pour le chapitre Profil : on est dans la ProfileStack (SettingsScreen),
    // navigate vers ProfileMain dans la même Stack pour dépiler Settings.
    if (chapter.id === 'profile') {
      navigation.navigate('ProfileMain');
      setTimeout(() => startChapter('profile'), 700);
      return;
    }
    if (chapter.stackScreen) {
      navigation.navigate(chapter.tabName, { screen: chapter.stackScreen });
    } else {
      navigation.navigate(chapter.tabName);
    }
    setTimeout(() => startChapter(chapter.id), 600);
  }, [navigation, startChapter]);
  const {
    profileThemeId, setProfileThemeId,
    godMode, setGodMode,
    trophyOverrides, setTrophyOverride, clearTrophyOverrides,
    bypassAnticheat, setBypassAnticheat,
    forceShowRituals, setForceShowRituals,
  } = useDevSettings();

  const { level } = useMemo(() => xpToLevel(totalXP), [totalXP]);
  const streak    = useMemo(() => computeStreak(activityLogs), [activityLogs]);

  const [weightUnit,   setWeightUnit]   = useState('kg');
  const [distUnit,     setDistUnit]     = useState('km');
  const [notifEnabled, setNotifEnabled] = useState(false);

  const [devVisible, setDevVisible] = useState(false);
  const [tapCount,   setTapCount]   = useState(0);

  // Console state
  const [targetLevel,     setTargetLevel]     = useState('');
  const [targetStreak,    setTargetStreak]    = useState('');
  const [targetXP,        setTargetXP]        = useState('');
  const [targetChests,    setTargetChests]    = useState('1');
  const [simLoading,      setSimLoading]      = useState(false);
  const [simFeedback,     setSimFeedback]     = useState('');
  const [trophyExpanded,  setTrophyExpanded]  = useState(false);
  const [testFriendTag,   setTestFriendTag]   = useState(null);
  const [infoModal, setInfoModal] = useState(null); // { title, body, destructive? }

  const [exporting,     setExporting]     = useState(false);
  const [healthModal,   setHealthModal]   = useState(false);
  const [deleteModal1,  setDeleteModal1]  = useState(false);
  const [deleteModal2,  setDeleteModal2]  = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  React.useEffect(() => {
    (async () => {
      try {
        const [wu, du, dv, ne] = await Promise.all([
          AsyncStorage.getItem(UNIT_WEIGHT_KEY),
          AsyncStorage.getItem(UNIT_DIST_KEY),
          AsyncStorage.getItem('athly:dev:devVisible:v1'),
          AsyncStorage.getItem(NOTIF_ENABLED_KEY),
        ]);
        if (wu) setWeightUnit(wu);
        if (du) setDistUnit(du);
        if (dv === 'true') setDevVisible(true);
        if (ne === 'true') setNotifEnabled(true);
      } catch (_) {}
    })();
  }, []);

  const saveWeightUnit = async (val) => {
    setWeightUnit(val);
    try { await AsyncStorage.setItem(UNIT_WEIGHT_KEY, val); } catch (_) {}
  };

  const saveDistUnit = async (val) => {
    setDistUnit(val);
    try { await AsyncStorage.setItem(UNIT_DIST_KEY, val); } catch (_) {}
  };

  const handleCheckUpdate = useCallback(async () => {
    setCheckingUpdate(true);
    setUpdateMsg('');
    const result = await checkUpdate();
    setUpdateMsg(checkResultMessage(result));
    setCheckingUpdate(false);
  }, [checkUpdate]);

  const handleVersionTap = useCallback(async () => {
    if (devVisible || !DEV_TOOLS_ENABLED) return;
    const next = tapCount + 1;
    setTapCount(next);
    if (next >= DEV_TAP_TARGET) {
      setDevVisible(true);
      setTapCount(0);
      try { await AsyncStorage.setItem('athly:dev:devVisible:v1', 'true'); } catch (_) {}
    }
  }, [tapCount, devVisible]);

  // Récupère le profil backend au montage : garantit que referralCode est
  // présent (généré paresseusement par getMe pour les comptes existants).
  useEffect(() => { refetchUser(); }, [refetchUser]);

  const handleShareReferral = useCallback(async () => {
    if (!user?.referralCode) return;
    const message = `Rejoins-moi sur Athly ! Utilise mon code de parrainage ${user.referralCode} à l'inscription : on gagne chacun un Gel de Streak et un Coupon de Niveau.`;

    // Navigateur sans partage natif (ordinateur, certains Android) : copie du
    // code dans le presse-papiers, avec confirmation, plutôt qu'un bouton muet.
    if (Platform.OS === 'web' && !(typeof navigator !== 'undefined' && navigator.share)) {
      try {
        await navigator.clipboard.writeText(message);
        showToast(`Code ${user.referralCode} copié. Colle-le dans un message à ton ami.`, 'success');
      } catch (_) {
        showToast(`Ton code de parrainage : ${user.referralCode}`, 'info', 6000);
      }
      return;
    }

    try {
      await Share.share({ message });
    } catch (_) {
      // Partage annulé par l'utilisateur : rien à faire
    }
  }, [user?.referralCode, showToast]);

  const handleNotifToggle = useCallback(async (val) => {
    if (val) {
      const granted = await requestNotificationPermissions();
      if (!granted) {
        setInfoModal({ title: 'Notifications désactivées', body: 'Active les notifications d\'Athly dans les réglages de ton téléphone, puis réessaie.' });
        return;
      }
      try {
        await scheduleDailyReminder();
      } catch (e) {
        setInfoModal({ title: 'Notification non programmée', body: 'Le rappel n\'a pas pu être programmé sur ce téléphone.', destructive: true });
        return;
      }
      setNotifEnabled(true);
      try { await AsyncStorage.setItem(NOTIF_ENABLED_KEY, 'true'); } catch (_) {}
    } else {
      await cancelDailyReminder();
      setNotifEnabled(false);
      try { await AsyncStorage.setItem(NOTIF_ENABLED_KEY, 'false'); } catch (_) {}
    }
  }, []);

  // ─── God Mode console handlers ────────────────────────────────────────────

  const showFeedback = useCallback((msg) => {
    setSimFeedback(msg);
    setTimeout(() => setSimFeedback(''), 2500);
  }, []);

  const runNotifTest = useCallback(async (type) => {
    try {
      setSimLoading(true);
      await fireTestNotification(type);
      showFeedback(type === 'orange' ? 'Notif orange dans 3 s...' : 'Notif violette dans 3 s...');
    } catch (e) {
      showFeedback('Erreur : ' + (getErrorMessage(e, 'inconnue')));
    } finally {
      setSimLoading(false);
    }
  }, [showFeedback]);

  const handleGodMode = useCallback(async (val) => {
    await setGodMode(val);
    if (val) setInfoModal({ title: 'God Mode activé', body: 'Utilise la console ci-dessous pour simuler ta progression.' });
  }, [setGodMode]);

  const [logoutConfirmVisible, setLogoutConfirmVisible] = useState(false);
  const handleLogout = () => setLogoutConfirmVisible(true);

  const runSim = useCallback(async (fn, successMsg) => {
    try {
      setSimLoading(true);
      await fn();
      await refresh();
      showFeedback(successMsg);
    } catch (e) {
      showFeedback('Erreur : ' + (getErrorMessage(e, 'inconnue')));
    } finally {
      setSimLoading(false);
    }
  }, [refresh, showFeedback]);

  // debugSetLevel (AsyncStorage local) + syncBackendLevel (user.level backend)
  // dans la foulée : sans ça, le niveau simulé par God Mode divergeait
  // silencieusement du niveau réellement stocké côté serveur — visible par
  // exemple dans le sélecteur de titres, qui vérifie le niveau backend (comme
  // le gating des coffres). syncBackendLevel échoue silencieusement en
  // production (404, endpoint dev-only) : ne bloque jamais la simulation locale.
  const setLevelEverywhere = async (n) => {
    await debugSetLevel(n);
    try {
      await syncBackendLevel(n);
      await refetchUser();
    } catch (_) { /* prod : endpoint indisponible, ignoré */ }
  };

  const handleSetLevel    = () => {
    const n = parseInt(targetLevel, 10);
    if (!targetLevel || isNaN(n) || n < 0 || n > 200) { showFeedback('Niveau invalide (0 à 200)'); return; }
    runSim(() => setLevelEverywhere(n), `Niveau ${n} appliqué`);
  };
  const handleAddXP       = () => runSim(() => debugAddXP(1000), '+1000 XP injectés');
  const handleAddCustomXP = () => {
    const n = parseInt(targetXP, 10);
    if (!targetXP || isNaN(n) || n <= 0) { showFeedback('Montant invalide (> 0)'); return; }
    runSim(() => debugAddXP(n), `+${n.toLocaleString('fr-FR')} XP injectés`);
    setTargetXP('');
  };
  const handlePlusLevel   = () => runSim(() => setLevelEverywhere(level + 1), `Passage au niveau ${level + 1}`);
  const handleMinusLevel  = () => {
    if (level <= 0) { showFeedback('Déjà au niveau 0'); return; }
    runSim(() => setLevelEverywhere(level - 1), `Retour au niveau ${level - 1}`);
  };
  const handleGenSessions = () => runSim(() => debugAddSessions(50), '50 séances injectées');
  const handleSimReps     = () => runSim(() => debugSimulateReps(3000), '~3000 répétitions simulées');
  const handleSetStreak   = () => {
    const n = parseInt(targetStreak, 10);
    if (!targetStreak || isNaN(n) || n < 1 || n > 365) { showFeedback('Streak invalide (1 à 365)'); return; }
    runSim(() => debugSetStreak(n), `Streak ${n} jours appliqué`);
  };
  const handleResetDailyXP = () => runSim(debugResetDailyXP, 'Quota XP quotidien réinitialisé');
  const [clearDebugConfirmVisible, setClearDebugConfirmVisible] = useState(false);
  const handleClearDebug = () => setClearDebugConfirmVisible(true);
  const confirmClearDebug = () => {
    setClearDebugConfirmVisible(false);
    runSim(debugClearDebugLogs, 'Logs DEBUG effacés');
  };
  const handleClearOverrides = () => {
    clearTrophyOverrides();
    showFeedback('Overrides trophées réinitialisés');
  };

  // Le niveau simulé ci-dessus (debugSetLevel…) reste 100% local (AsyncStorage) —
  // il ne débloque pas les fonctionnalités gated côté serveur (coffres, niveau 11+).
  // Ce bouton pousse le niveau affiché vers le user.level backend pour tester
  // ces features sans dizaines de vraies séances. Bloqué en production (404).
  const handleSyncBackendLevel = useCallback(async () => {
    try {
      setSimLoading(true);
      const res = await syncBackendLevel(level);
      await refetchUser();
      showFeedback(`Backend synchronisé : niveau ${res.level} (${res.rank})`);
    } catch (e) {
      const msg = e?.status === 404
        ? 'Indisponible en production.'
        : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [level, refetchUser, showFeedback]);

  // Crédite des CHEST_KEY backend pour tester l'ouverture de coffre sans
  // attendre les paliers de 5h de séance. Bloqué en production (404).
  const handleGiveChests = useCallback(async () => {
    const n = parseInt(targetChests, 10);
    if (!targetChests || isNaN(n) || n < 1 || n > 50) { showFeedback('Quantité invalide (1 à 50)'); return; }
    try {
      setSimLoading(true);
      const res = await giveChests(n);
      showFeedback(`+${n} coffre(s) (total : ${res.chestCount})`);
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [targetChests, showFeedback]);

  // Génère 2 amis acceptés + 1 demande en attente pour tester l'écran Social
  // (Classement, création de Groupe, Accepter/Refuser) sans dépendre de vrais
  // comptes tiers. Idempotent côté backend. Bloqué en production (404).
  const handleMockSocial = useCallback(async () => {
    try {
      setSimLoading(true);
      const res = await generateMockSocial();
      showFeedback(res.message || 'Réseau social de test généré');
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [showFeedback]);

  // Crée un compte de test PAS déjà ami — seul moyen de tester en solo le
  // parcours complet "Ajouter un ami" (recherche par tag, preview, envoi).
  // Bloqué en production (404).
  const handleSimulateSearchableFriend = useCallback(async () => {
    try {
      setSimLoading(true);
      const res = await simulateSearchableFriend();
      // Le tag doit rester lisible le temps de changer d'écran (Réglages →
      // Social) pour le saisir dans "Ajouter un ami" — le feedback normal
      // s'efface après 2,5s, largement trop court pour ça. Affiché à part,
      // de façon persistante, tant que ce compte de test reste valide.
      if (res.tag) {
        setTestFriendTag(res.tag);
        showFeedback('Compte de test créé, tag affiché ci-dessous');
      } else {
        showFeedback(res.message || 'Compte de test créé');
      }
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [showFeedback]);

  // Crée un lobby Multi avec un coéquipier factice (isTestBot) et envoie une
  // vraie notification push d'invitation à soi-même — seul moyen de tester en
  // solo le parcours complet Lobby Multi (invitation, rejoindre, prêt, séance,
  // bonus de groupe). Bloqué en production (404).
  const handleSimulateLobbyInvite = useCallback(async () => {
    try {
      setSimLoading(true);
      const res = await simulateLobbyInvite();
      showFeedback(res.message || 'Invitation de test créée');
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [showFeedback]);

  // Débloque tous les titres du catalogue (Section X) sans passer par leurs
  // conditions réelles — teste le sélecteur en un clic. Bloqué en production (404).
  const handleGiveAllTitles = useCallback(async () => {
    try {
      setSimLoading(true);
      const res = await giveAllTitles();
      await refetchUser();
      showFeedback(res.message || 'Tous les titres débloqués');
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [showFeedback, refetchUser]);

  // Injecte 1 exemplaire de CHAQUE objet existant (consommables + cosmétiques
  // Uniques réclamables) pour tout tester en un clic. Bloqué en production (404).
  const handleGiveAllItems = useCallback(async () => {
    try {
      setSimLoading(true);
      const res = await giveAllItems();
      await refetchUser();
      showFeedback(res.message || 'Tous les objets ajoutés');
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [showFeedback, refetchUser]);

  // Formatte un retour "+N trophée(s) débloqué(s)" à partir de newlyUnlocked,
  // partagé par les 3 simulateurs de trophées backend ci-dessous.
  const feedbackWithUnlocks = useCallback((baseMessage, newlyUnlocked) => {
    if (newlyUnlocked && newlyUnlocked.length > 0) {
      return `${baseMessage} · ${newlyUnlocked.length} trophée(s) débloqué(s)`;
    }
    return `${baseMessage} (déjà débloqué)`;
  }, []);

  // Incrémente totalChestsOpened sans vraies ouvertures de coffre — permet de
  // tester les trophées CHEST_1…CHEST_200 et le thème Rouge Sang (100 coffres)
  // sans enchaîner des dizaines d'ouvertures manuelles. Bloqué en prod (404).
  const handleSimulateChests = useCallback(async () => {
    const n = parseInt(targetChests, 10);
    if (!targetChests || isNaN(n) || n < 1 || n > 250) { showFeedback('Quantité invalide (1 à 250)'); return; }
    try {
      setSimLoading(true);
      const res = await simulateChestsOpened(n);
      await refetchUser();
      showFeedback(feedbackWithUnlocks(`+${n} coffre(s) simulé(s) (total : ${res.totalChestsOpened})`, res.newlyUnlocked));
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [targetChests, showFeedback, refetchUser, feedbackWithUnlocks]);

  // Lève une erreur non gérée pour vérifier la remontée des erreurs (#63).
  const handleErrorTest = useCallback(() => {
    showFeedback(triggerTestError()
      ? 'Erreur de test envoyée.'
      : 'Remontée des erreurs inactive : SENTRY_DSN absente ou plateforme non web.');
  }, [showFeedback]);

  // Crée un filleul factice pour débloquer FIRST_REFERRAL (parrainage) sans
  // avoir à créer un vrai second compte. Bloqué en production (404).
  const handleSimulateReferral = useCallback(async () => {
    try {
      setSimLoading(true);
      const res = await simulateReferral();
      await refetchUser();
      showFeedback(feedbackWithUnlocks('Parrainage simulé', res.newlyUnlocked));
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [showFeedback, refetchUser, feedbackWithUnlocks]);

  // Force la date de naissance à aujourd'hui pour débloquer BIRTHDAY_SET et
  // BIRTHDAY_CELEBRATED sans attendre le vrai jour J. Bloqué en prod (404).
  const handleSimulateBirthday = useCallback(async () => {
    try {
      setSimLoading(true);
      const res = await simulateBirthday();
      await refetchUser();
      showFeedback(feedbackWithUnlocks('Anniversaire simulé', res.newlyUnlocked));
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [showFeedback, refetchUser, feedbackWithUnlocks]);

  // ── Vague 1 : groupe, météo, activité, Hall of Shame, secouer ────────────
  // Ces 4 outils sont le SEUL moyen de tester ces fonctionnalités en solo :
  // elles dépendent toutes d'un groupe à plusieurs membres et/ou d'un second
  // appareil, ce qu'un testeur seul ne peut pas reproduire manuellement.

  // Crée un groupe de test avec 3 coéquipiers factices (Prêt/Actif/Validé) —
  // teste la Météo des séances, le multiplicateur de groupe et sert de base
  // aux 3 autres outils ci-dessous. Bloqué en production (404).
  const handleSimulateGroup = useCallback(async () => {
    try {
      setSimLoading(true);
      const res = await simulateGroup();
      showFeedback(res.message || 'Groupe de test créé');
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [showFeedback]);

  // Publie un événement factice au nom d'un coéquipier — teste l'ActivityFeedModal
  // et les réactions. Nécessite d'avoir d'abord lancé "Simuler un groupe".
  const handleSimulateActivityEvent = useCallback(async () => {
    try {
      setSimLoading(true);
      const res = await simulateActivityEvent();
      showFeedback(res.message || 'Événement simulé');
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [showFeedback]);

  // Recule lastValidatedDate du groupe pour déclencher le Hall of Shame au
  // prochain chargement de l'onglet Groupe.
  const handleSimulateStreakBreak = useCallback(async () => {
    try {
      setSimLoading(true);
      const res = await simulateStreakBreak();
      showFeedback(res.message || 'Rupture de streak simulée');
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [showFeedback]);

  // Envoie une vraie notification push au propre appareil du testeur — seul
  // moyen de vérifier de bout en bout que l'infra push fonctionne sans
  // second compte/appareil pour recevoir la notification.
  const handleSimulateShakeSelf = useCallback(async () => {
    try {
      setSimLoading(true);
      const res = await simulateShakeSelf();
      showFeedback(res.message || (res.pushed ? 'Notification envoyée' : 'Échec d\'envoi'));
    } catch (e) {
      const msg = e?.status === 404 ? 'Indisponible en production.' : (getErrorMessage(e, 'inconnue'));
      showFeedback('Erreur : ' + msg);
    } finally {
      setSimLoading(false);
    }
  }, [showFeedback]);

  const handleLockDevSection = useCallback(async () => {
    setDevVisible(false);
    setTapCount(0);
    await setGodMode(false);
    try { await AsyncStorage.removeItem('athly:dev:devVisible:v1'); } catch (_) {}
  }, [setGodMode]);

  const doDeleteAccount = useCallback(async () => {
    try {
      setDeleteLoading(true);

      // 1. Suppression côté serveur (cascade complète, voir user.service.js)
      await deleteAccount();

      // 2. Effacement des données locales de CE compte uniquement : les
      //    données d'un autre compte déjà utilisé sur cet appareil sont gardées.
      await clearAccountScope(user?._id || user?.id);

      // 3. Reset des états en mémoire des contextes
      clearWorkoutLogs();
      clearSavedWorkouts();
      clearQuests();
      clearCustomExercises();
      setUser(null);

      // 4. Notification + déconnexion → redirection automatique vers la connexion
      showToast('Ton compte et toutes tes données ont été supprimés.', 'success', 5000);
      await signOut();
    } catch (e) {
      setDeleteModal2(false);
      setDeleteLoading(false);
      showToast(getErrorMessage(e, 'La suppression du compte n\'a pas abouti. Réessaie dans un instant.'), 'error', 6000);
    }
  }, [user, signOut, setUser, showToast, clearWorkoutLogs, clearSavedWorkouts, clearQuests, clearCustomExercises]);

  // L'appareil ne doit plus recevoir les notifications de ce compte. Sans réseau,
  // la déconnexion se fait quand même au bout de 3 s.
  const confirmLogout = useCallback(async () => {
    setLogoutConfirmVisible(false);
    if (Platform.OS !== 'web') {
      await Promise.race([
        registerPushToken(null).catch(() => {}),
        new Promise((resolve) => { setTimeout(resolve, 3000); }),
      ]);
    }
    await signOut();
  }, [signOut]);

  const handleExport = useCallback(async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const data = await exportMyData();
      saveJsonFile(`athly-donnees-${new Date().toISOString().slice(0, 10)}.json`, data);
      showToast('Le fichier de tes données est prêt.', 'success');
    } catch (e) {
      if (!e.isSessionExpired) showToast(getErrorMessage(e, "L'export n'a pas abouti. Réessaie dans un instant."), 'error');
    } finally {
      setExporting(false);
    }
  }, [exporting, showToast]);

  const handleDeleteHealth = useCallback(async () => {
    setHealthModal(false);
    try {
      await deleteHealthData();
      // Les dernières réponses gardées pour le hors ligne contiennent ces données.
      await purgeApiCache();
      refetchUser();
      showToast('Tes données physiques sont effacées.', 'success');
    } catch (e) {
      if (e.isSessionExpired) return;
      showToast(getErrorMessage(e, 'L\'effacement n\'a pas abouti. Réessaie dans un instant.'), 'error');
    }
  }, [refetchUser, showToast]);

  // ─── Trophies evaluation ──────────────────────────────────────────────────

  const evaluatedTrophies = useMemo(
    () => evaluateTrophies(level, sessionLogs.length, sessionLogs, totalXP, trophyOverrides),
    [level, sessionLogs, totalXP, trophyOverrides],
  );

  // Trophées backend V2 (anniversaire, collection d'objets, coffres, social) —
  // sans eux, le panneau God Mode n'affichait que les 40 trophées locaux.
  // Lecture seule ici : pas d'override dev possible sur des données serveur.
  const [backendAchievements, setBackendAchievements] = useState([]);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getAchievements()
        .then((res) => { if (!cancelled) setBackendAchievements(res.achievements ?? []); })
        .catch(() => {});
      return () => { cancelled = true; };
    }, []),
  );

  const normalizedBackendTrophies = useMemo(
    () => backendAchievements.map((a) => ({
      ...normalizeAchievement(a),
      category: BACKEND_CATEGORY_MAP[a.category] || 'collection',
      isBackend: true,
    })),
    [backendAchievements],
  );

  const allTrophyCategories = useMemo(() => [...TROPHY_CATEGORIES, COLLECTION_CATEGORY], []);
  const fullTrophyList = useMemo(
    () => [...evaluatedTrophies, ...normalizedBackendTrophies],
    [evaluatedTrophies, normalizedBackendTrophies],
  );

  // Le Trophée Ultime exige la collection complète (local + backend) — voir
  // la même règle dans TrophyRoomScreen.js.
  const ultimateUnlocked = backendAchievements.length > 0 && fullTrophyList.every((t) => t.unlocked);

  const unlockedCosmetics = user?.unlockedCosmetics ?? [];
  const totalChestsOpened = user?.totalChestsOpened ?? 0;
  const unlockedThemes = PROFILE_THEMES.filter((t) => !isThemeLocked(t, level, unlockedCosmetics));
  const bloodSangTheme  = PROFILE_THEMES.find((t) => t.id === 'blood_sang');
  const bloodSangLocked = bloodSangTheme ? isThemeLocked(bloodSangTheme, level, unlockedCosmetics) : false;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >

        {/* ═══ COMPTE ═══════════════════════════════════════════════════════════ */}
        <SectionLabel label="Compte" />
        <SettingsGroup>
          <SettingsRow label="Modifier le profil" last={false} chevron onPress={() => navigation.navigate('EditProfile')}>
            <Ionicons name="create-outline" size={16} color={Colors.textMuted} />
          </SettingsRow>
          <SettingsRow label="Comptes bloqués" last={false} chevron onPress={() => navigation.navigate('BlockedUsers')}>
            <Ionicons name="ban-outline" size={16} color={Colors.textMuted} />
          </SettingsRow>
          {Platform.OS === 'web' ? (
            <SettingsRow label="Exporter mes données" last={false} onPress={handleExport}>
              {exporting
                ? <ActivityIndicator size="small" color={Colors.textMuted} />
                : <Ionicons name="download-outline" size={16} color={Colors.textMuted} />}
            </SettingsRow>
          ) : null}
          <SettingsRow label="Effacer mes données physiques" last chevron onPress={() => setHealthModal(true)}>
            <Ionicons name="body-outline" size={16} color={Colors.textMuted} />
          </SettingsRow>
        </SettingsGroup>

        {/* ═══ PARRAINAGE ═══════════════════════════════════════════════════════ */}
        <SectionLabel label="Parrainage" />
        <SettingsGroup>
          <SettingsRow label="Mon code" last>
            <View style={styles.referralRow}>
              <Text style={styles.referralCode}>{user?.referralCode || '…'}</Text>
              <TouchableOpacity accessibilityLabel="Partager" accessibilityRole="button"
                style={styles.referralShareBtn}
                onPress={handleShareReferral}
                disabled={!user?.referralCode}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.8}
              >
                <Ionicons name="share-social-outline" size={16} color={Colors.primary} />
              </TouchableOpacity>
            </View>
          </SettingsRow>
        </SettingsGroup>
        <Text style={styles.referralHint}>
          Partage ton code : ton filleul et toi recevez chacun un Gel de Streak et un Coupon
          de Niveau, et vous devenez amis automatiquement.
        </Text>

        {/* ═══ UNITÉS ═══════════════════════════════════════════════════════════ */}
        {FEATURES.unitSettings && (
          <>
            <SectionLabel label="Unités" />
            <SettingsGroup>
              <SettingsRow label="Poids" last={false}>
                <View style={styles.segRow}>
                  <SegBtn label="kg"  active={weightUnit === 'kg'}  onPress={() => saveWeightUnit('kg')} />
                  <SegBtn label="lbs" active={weightUnit === 'lbs'} onPress={() => saveWeightUnit('lbs')} />
                </View>
              </SettingsRow>
              <SettingsRow label="Distance" last>
                <View style={styles.segRow}>
                  <SegBtn label="km"    active={distUnit === 'km'}    onPress={() => saveDistUnit('km')} />
                  <SegBtn label="miles" active={distUnit === 'miles'} onPress={() => saveDistUnit('miles')} />
                </View>
              </SettingsRow>
            </SettingsGroup>
          </>
        )}

        {/* ═══ APPARENCE ════════════════════════════════════════════════════════ */}
        <SectionLabel label="Apparence" />
        <SettingsGroup>
          <View style={[styles.row, styles.rowSep]}>
            <View style={styles.rowLabelWrap}>
              <Text style={styles.rowLabel}>Thème du profil</Text>
              <Text style={styles.rowSub}>
                {unlockedThemes.length} sur {PROFILE_THEMES.length} débloqués. Les autres se gagnent en montant de niveau.
              </Text>
            </View>
          </View>
          <View style={styles.themeGrid} ref={themesRef} onLayout={onThemesLayout} collapsable={false}>
            {PROFILE_THEMES.map((theme) => {
              const locked   = isThemeLocked(theme, level, unlockedCosmetics);
              const selected = profileThemeId === theme.id;
              const requirement = theme.requiresCosmetic ? '100 coffres' : `Niv. ${theme.unlockLevel}`;
              return (
                <TouchableOpacity accessibilityRole="radio"
                  key={theme.id}
                  accessibilityLabel={locked ? `${theme.name}, verrouillé, ${requirement}` : theme.name}
                  accessibilityState={{ checked: selected, disabled: locked }}
                  style={[styles.themeItem, selected && styles.themeItemSel]}
                  onPress={() => !locked && setProfileThemeId(theme.id)}
                  disabled={locked}
                  activeOpacity={0.75}
                >
                  <View style={[styles.themeSwatch, { backgroundColor: theme.accentColor || Colors.primary }, theme.accentColor === null && { backgroundColor: '#444', borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.textMuted }, locked && styles.themeSwatchLocked]}>
                    {locked ? <Ionicons name="lock-closed" size={13} color={Colors.textPrimary} /> : null}
                  </View>
                  {selected && <View style={styles.themeCheck}><Ionicons name="checkmark" size={10} color="#fff" /></View>}
                  <Text style={[styles.themeLabel, selected && { color: Colors.textPrimary }]} numberOfLines={2}>{theme.name}</Text>
                  {locked ? <Text style={styles.themeReq}>{requirement}</Text> : null}
                </TouchableOpacity>
              );
            })}
          </View>
          {bloodSangLocked && (
            <View style={styles.themeSpecialHint}>
              <Ionicons name="lock-closed" size={13} color={Colors.textSecondary} />
              <Text style={styles.themeSpecialHintTxt}>
                Rouge Sang se débloque après 100 coffres ouverts. Tu en as ouvert {Math.min(totalChestsOpened, 100)}.
              </Text>
            </View>
          )}
        </SettingsGroup>

        {/* ═══ NOTIFICATIONS ════════════════════════════════════════════════════ */}
        {(Platform.OS !== 'web' || FEATURES.webNotificationsNotice) && (
          <>
            <SectionLabel label="Notifications" />
            <SettingsGroup>
              {Platform.OS === 'web' ? (
                <View style={styles.row}>
                  <Text style={styles.webNotice}>
                    Les rappels d'entraînement ne sont pas encore disponibles sur la version web d'Athly.
                  </Text>
                </View>
              ) : (
                <SettingsRow label="Rappels d'entraînement" last>
                  <Switch value={notifEnabled} onValueChange={handleNotifToggle}
                    accessibilityLabel="Rappels d'entraînement"
                    trackColor={{ false: 'rgba(255,255,255,0.12)', true: Colors.primary }} thumbColor="#fff" />
                </SettingsRow>
              )}
            </SettingsGroup>
          </>
        )}

        {/* ═══ APPLICATION (web) ════════════════════════════════════════════════ */}
        {Platform.OS === 'web' && (
          <>
            <SectionLabel label="Application" />
            <SettingsGroup>
              {installState === 'installed' ? (
                <SettingsRow label="Application installée" last>
                  <Ionicons name="checkmark-circle" size={18} color={Colors.success} />
                </SettingsRow>
              ) : (
                <SettingsRow label="Installer l'application" last chevron onPress={() => navigation.navigate('InstallApp')}>
                  <Ionicons name="download-outline" size={16} color={Colors.textMuted} />
                </SettingsRow>
              )}
            </SettingsGroup>
          </>
        )}

        {/* ═══ INFORMATIONS ═════════════════════════════════════════════════════ */}
        <SectionLabel label="Informations" />
        <SettingsGroup>
          <SettingsRow label="Politique de confidentialité" chevron onPress={() => navigation.navigate('Legal', { doc: 'confidentialite' })} />
          <SettingsRow label="Conditions d'utilisation" chevron onPress={() => navigation.navigate('Legal', { doc: 'conditions' })} />
          <SettingsRow label="Mentions légales" chevron last={false} onPress={() => navigation.navigate('Legal', { doc: 'mentions-legales' })} />
          <TouchableOpacity accessibilityRole="button" onPress={handleVersionTap} activeOpacity={0.7}>
            <View style={styles.row}>
              <View style={styles.rowLabelWrap}>
                <Text style={styles.rowLabel}>Version</Text>
              </View>
              <Text style={styles.valueText}>{formatVersion(APP_VERSION, runningBuild)}</Text>
            </View>
          </TouchableOpacity>
          {Platform.OS === 'web' && (
            <View style={styles.updateBlock}>
              {updateBanner.canApply && updateBanner.kind === 'available' ? (
                <TouchableOpacity
                  style={styles.updateBtn} onPress={applyUpdate}
                  accessibilityRole="button" accessibilityLabel="Mettre à jour Athly" activeOpacity={0.8}
                >
                  <Text style={styles.updateBtnTxt}>Mettre à jour</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.updateBtn} onPress={handleCheckUpdate} disabled={checkingUpdate}
                  accessibilityRole="button" accessibilityLabel="Rechercher une mise à jour"
                  accessibilityState={{ busy: checkingUpdate, disabled: checkingUpdate }} activeOpacity={0.8}
                >
                  {checkingUpdate
                    ? <ActivityIndicator size="small" color={Colors.primary} />
                    : <Text style={styles.updateBtnTxt}>Rechercher une mise à jour</Text>}
                </TouchableOpacity>
              )}
              {workoutActive && updateBanner.kind === 'deferred' ? (
                <Text style={styles.updateMsg} accessibilityLiveRegion="polite">
                  Une nouvelle version est disponible. Elle sera proposée à la fin de ta séance.
                </Text>
              ) : (
                <Text style={styles.updateMsg} accessibilityLiveRegion="polite">{updateMsg}</Text>
              )}
            </View>
          )}
        </SettingsGroup>

        {/* ═══ MODE DÉVELOPPEUR ════════════════════════════════════════════════ */}
        {DEV_TOOLS_ENABLED && devVisible && (
          <>
            <SectionLabel label="Mode Développeur" />
            <SettingsGroup>
              <SettingsRow label="God Mode" last={false}>
                <Switch value={godMode} onValueChange={handleGodMode}
                  trackColor={{ false: 'rgba(255,255,255,0.12)', true: Colors.gold }}
                  thumbColor={godMode ? Colors.gold : '#fff'} />
              </SettingsRow>
              <SettingsRow label="Bypass anti-triche (5 min)" last={false}>
                <Switch value={bypassAnticheat} onValueChange={setBypassAnticheat}
                  trackColor={{ false: 'rgba(255,255,255,0.12)', true: 'rgba(245,158,11,0.8)' }}
                  thumbColor={bypassAnticheat ? Colors.warningAmber : '#fff'} />
              </SettingsRow>
              <SettingsRow label="Forcer l'affichage des rituels" last={false}>
                <Switch value={forceShowRituals} onValueChange={setForceShowRituals}
                  trackColor={{ false: 'rgba(255,255,255,0.12)', true: 'rgba(110,106,240,0.8)' }}
                  thumbColor={forceShowRituals ? Colors.secondaryAccent : '#fff'} />
              </SettingsRow>
              <SettingsRow label="Erreur de test (remontée)" last>
                <DevBtn label="Envoyer" onPress={handleErrorTest} />
              </SettingsRow>
            </SettingsGroup>

            {godMode && (
              <View style={styles.devConsole}>
                <View style={styles.devHeader}>
                  <Ionicons name="terminal-outline" size={14} color={Colors.gold} />
                  <Text style={styles.devHeaderText}>Console de Simulation</Text>
                  <View style={styles.devLiveBadge}>
                    <View style={styles.devLiveDot} />
                    <Text style={styles.devLiveText}>LIVE</Text>
                  </View>
                </View>

                {/* Live stats */}
                <View style={styles.devStats}>
                  <DevStat label="Niveau" value={level} />
                  <DevStat label="XP total" value={totalXP.toLocaleString('fr-FR')} />
                  <DevStat label="Streak" value={`${streak}j`} />
                  <DevStat label="Séances" value={sessionLogs.length} />
                </View>

                {/* ── PROGRESSION (Niveau, XP, sync backend) ── */}
                <DevSection title="Progression" icon="trending-up" defaultOpen>
                  <View style={styles.devInputRow}>
                    <TextInput style={styles.devInput} value={targetLevel} onChangeText={setTargetLevel}
                      keyboardType="number-pad" placeholder={`${level}`}
                      placeholderTextColor="rgba(255,215,0,0.3)" returnKeyType="done" />
                    <DevBtn label="Set niveau" onPress={handleSetLevel} disabled={simLoading} />
                  </View>
                  <View style={styles.devBtnRow}>
                    <DevBtn label="+1000 XP" onPress={handleAddXP} disabled={simLoading} flex />
                    <DevBtn label="+1 Niv"   onPress={handlePlusLevel}  disabled={simLoading || level >= 200} flex />
                    <DevBtn label="-1 Niv"   onPress={handleMinusLevel} disabled={simLoading || level <= 0} flex variant="dim" />
                  </View>
                  <View style={styles.devInputRow}>
                    <TextInput style={styles.devInput} value={targetXP} onChangeText={setTargetXP}
                      keyboardType="number-pad" placeholder="XP à ajouter"
                      placeholderTextColor="rgba(255,215,0,0.3)" returnKeyType="done" />
                    <DevBtn label="+ XP" onPress={handleAddCustomXP} disabled={simLoading} />
                  </View>
                  <Text style={styles.devHint}>XP requis Niv.{level + 1} : {xpForLevel(level + 1).toLocaleString('fr-FR')}</Text>

                  <View style={styles.devSubDivider} />
                  <Text style={styles.devHint}>
                    Le niveau ci-dessus est local uniquement. Les coffres et fonctionnalités
                    serveur (niveau 11+) lisent le niveau backend, synchronise pour les tester.
                  </Text>
                  <View style={styles.devBtnRow}>
                    <DevBtn
                      label={`Pousser niveau ${level} vers le backend`}
                      onPress={handleSyncBackendLevel}
                      disabled={simLoading}
                      flex
                    />
                  </View>
                </DevSection>

                {/* ── INVENTAIRE & COFFRES ── */}
                <DevSection title="Inventaire & coffres" icon="cube">
                  <Text style={styles.devHint}>
                    Coffres injectés directement en base, pour tester l'Inventaire
                    sans dizaines de vraies actions.
                  </Text>
                  <View style={styles.devInputRow}>
                    <TextInput style={styles.devInput} value={targetChests} onChangeText={setTargetChests}
                      keyboardType="number-pad" placeholder="1"
                      placeholderTextColor="rgba(255,215,0,0.3)" returnKeyType="done" />
                    <DevBtn label="+ Coffre(s)" onPress={handleGiveChests} disabled={simLoading} />
                    <DevBtn label="Simuler ouverts" onPress={handleSimulateChests} disabled={simLoading} />
                  </View>
                  <Text style={styles.devHint}>
                    « + Coffre(s) » ajoute des CHEST_KEY à ouvrir manuellement. « Simuler ouverts »
                    incrémente directement le compteur de coffres ouverts (trophées CHEST_1…CHEST_200,
                    thème Rouge Sang à 100).
                  </Text>
                  <View style={styles.devBtnRow}>
                    <DevBtn
                      label="Tout obtenir (All Items)"
                      onPress={handleGiveAllItems}
                      disabled={simLoading}
                      variant="violet"
                      flex
                    />
                  </View>
                  <Text style={styles.devHint}>
                    Ajoute 1 exemplaire de chaque objet (consommables + cosmétiques Uniques
                    réclamables) dans l'inventaire, pour tout tester d'un coup.
                  </Text>
                </DevSection>

                {/* ── RÉSEAU SOCIAL ── */}
                <DevSection title="Réseau social" icon="people">
                  <Text style={styles.devHint}>
                    Faux amis générés directement en base, pour tester l'écran Social
                    sans dépendre de vrais comptes tiers.
                  </Text>
                  <View style={styles.devBtnRow}>
                    <DevBtn
                      label="Générer un réseau social de test"
                      onPress={handleMockSocial}
                      disabled={simLoading}
                      flex
                    />
                  </View>
                  <Text style={styles.devHint}>
                    Crée FauxAmi_1 et FauxAmi_2 (amis acceptés, pour Classement et Groupe)
                    et FauxAmi_3 (demande en attente, pour Accepter/Refuser). Rejouable sans doublons.
                  </Text>
                  <View style={styles.devBtnRow}>
                    <DevBtn label="Simuler un parrainage" onPress={handleSimulateReferral} disabled={simLoading} flex />
                    <DevBtn label="Simuler un anniversaire" onPress={handleSimulateBirthday} disabled={simLoading} flex />
                  </View>
                  <Text style={styles.devHint}>
                    Débloquent respectivement le trophée « Recruteur Athly » (parrainage) et les
                    trophées anniversaire, sans attendre un vrai filleul ou le vrai jour J.
                  </Text>

                  <View style={styles.devSubDivider} />
                  <View style={styles.devBtnRow}>
                    <DevBtn label="Créer un ami cherchable (test)" onPress={handleSimulateSearchableFriend} disabled={simLoading} flex />
                  </View>
                  <Text style={styles.devHint}>
                    Crée un compte "TestAmi" PAS déjà ami avec un # généré aléatoirement.
                    Le tag exact reste affiché juste en dessous (pas le message temporaire,
                    trop court pour changer d'écran) - saisis-le tel quel dans "Ajouter un
                    ami" côté Social. Ne tape jamais "0000", ce n'est qu'un exemple de format.
                  </Text>
                  {testFriendTag && (
                    <View style={styles.testTagBox}>
                      <Text style={styles.testTagLabel}>TAG DU COMPTE DE TEST</Text>
                      <Text style={styles.testTagValue}>{testFriendTag}</Text>
                    </View>
                  )}
                </DevSection>

                {/* ── GROUPE DE STREAK (V2) ── */}
                <DevSection title="Groupe de streak" icon="flame" badge="V2">
                  <Text style={styles.devHint}>
                    Ces outils sont le seul moyen de tester la Météo des séances, le flux
                    d'activité, le Hall of Shame et le bouton Secouer sans un second
                    compte/appareil.
                  </Text>
                  <View style={styles.devBtnRow}>
                    <DevBtn label="Simuler un groupe" onPress={handleSimulateGroup} disabled={simLoading} flex />
                  </View>
                  <Text style={styles.devHint}>
                    Crée un groupe avec 3 coéquipiers factices, un par statut de Météo des
                    séances testable (Prêt / Actif / Validé ; le 4e, En sommeil,
                    s'obtient en ne touchant à aucun des trois). Rejouable sans doublons.
                  </Text>
                  <View style={styles.devBtnRow}>
                    <DevBtn label="Simuler un événement d'activité" onPress={handleSimulateActivityEvent} disabled={simLoading} flex />
                  </View>
                  <Text style={styles.devHint}>
                    Publie un PR battu ou un coffre Légendaire au nom d'un coéquipier -
                    déclenche l'ActivityFeedModal au prochain lancement. Nécessite d'avoir
                    d'abord simulé un groupe.
                  </Text>
                  <View style={styles.devBtnRow}>
                    <DevBtn label="Simuler une rupture de streak" onPress={handleSimulateStreakBreak} disabled={simLoading} flex />
                  </View>
                  <Text style={styles.devHint}>
                    Recule la dernière validation du groupe pour déclencher le Hall of Shame
                    dès le prochain chargement de l'onglet Groupe.
                  </Text>
                  <View style={styles.devBtnRow}>
                    <DevBtn label="Me secouer (push réel)" onPress={handleSimulateShakeSelf} disabled={simLoading} flex variant="orange" />
                  </View>
                  <Text style={styles.devHint}>
                    Envoie une vraie notification push à ton propre appareil, avec le texte
                    troll du bouton Secouer : vérifie l'infra push de bout en bout.
                  </Text>
                </DevSection>

                {/* ── LOBBY MULTI (V2) ── */}
                <DevSection title="Lobby Multi" icon="people" badge="V2">
                  <View style={styles.devBtnRow}>
                    <DevBtn label="Simuler une invitation Multi" onPress={handleSimulateLobbyInvite} disabled={simLoading} flex variant="orange" />
                  </View>
                  <Text style={styles.devHint}>
                    Crée un lobby avec un coéquipier factice et t'envoie une vraie
                    notification push d'invitation : teste tout le parcours en solo :
                    popup "X t'invite", rejoindre, se déclarer prêt, faire sa séance,
                    et voir le bonus XP de groupe à la fin (le coéquipier factice suit
                    automatiquement chacun de tes statuts).
                  </Text>
                </DevSection>

                {/* ── TITRES (Section X) ── */}
                <DevSection title="Titres" icon="ribbon">
                  <View style={styles.devBtnRow}>
                    <DevBtn label="Débloquer tous les titres" onPress={handleGiveAllTitles} disabled={simLoading} flex />
                  </View>
                  <Text style={styles.devHint}>
                    Débloque directement les 17 titres du catalogue, sans passer par leurs
                    conditions réelles : teste le sélecteur de titres en un clic.
                  </Text>
                </DevSection>

                {/* ── SIMULATION DE SÉANCES ── */}
                <DevSection title="Simulation de séances" icon="barbell">
                  <View style={styles.devBtnRow}>
                    <DevBtn label="50 séances" onPress={handleGenSessions} disabled={simLoading} flex />
                    <DevBtn label="3000 reps"  onPress={handleSimReps}     disabled={simLoading} flex />
                  </View>
                  <Text style={styles.devHint}>Injecte des logs réalistes sur les N derniers jours.</Text>

                  <View style={styles.devSubDivider} />
                  <View style={styles.devInputRow}>
                    <TextInput style={styles.devInput} value={targetStreak} onChangeText={setTargetStreak}
                      keyboardType="number-pad" placeholder={`${streak}`}
                      placeholderTextColor="rgba(255,215,0,0.3)" returnKeyType="done" />
                    <DevBtn label="Set streak perso" onPress={handleSetStreak} disabled={simLoading} />
                  </View>
                </DevSection>

                {/* ── TROPHÉES ── */}
                <DevSection title="Trophées" icon="trophy">
                  {/* Statut Trophée Ultime */}
                  <View style={styles.trophyUltimateRow}>
                    <Ionicons name="infinite" size={14} color={ultimateUnlocked ? Colors.gold : Colors.textMuted} />
                    <Text style={[styles.trophyUltimateLabel, { color: ultimateUnlocked ? Colors.gold : Colors.textMuted }]}>
                      {ULTIMATE_TROPHY.label}
                    </Text>
                    <Text style={[styles.trophyUltimateSub, { color: ultimateUnlocked ? Colors.success : Colors.textMuted }]}>
                      {ultimateUnlocked ? 'Débloqué' : `${fullTrophyList.filter(t => t.unlocked).length}/${fullTrophyList.length}`}
                    </Text>
                  </View>

                  {/* Actions de masse */}
                  <View style={styles.devBtnRow}>
                    <DevBtn
                      label="Tout débloquer"
                      onPress={() => {
                        TROPHY_CATALOG.forEach(t => setTrophyOverride(t.id, true));
                        showFeedback('Tous les trophées débloqués');
                      }}
                      disabled={simLoading}
                      flex
                    />
                    <DevBtn
                      label="Tout réinitialiser"
                      onPress={() => { clearTrophyOverrides(); showFeedback('Overrides réinitialisés'); }}
                      disabled={simLoading}
                      flex
                      variant="dim"
                    />
                  </View>

                  {/* Accordéon — liste individuelle */}
                  <TouchableOpacity accessibilityRole="button"
                    style={styles.trophyAccordionHeader}
                    onPress={() => setTrophyExpanded(v => !v)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.trophyAccordionLabel}>
                      Gestion individuelle des trophées
                    </Text>
                    <Ionicons
                      name={trophyExpanded ? 'chevron-up' : 'chevron-down'}
                      size={14}
                      color="rgba(255,215,0,0.5)"
                    />
                  </TouchableOpacity>

                  {trophyExpanded && allTrophyCategories.map((cat) => {
                    const catTrophies = fullTrophyList.filter((t) => t.category === cat.id);
                    if (catTrophies.length === 0) return null;
                    return (
                      <View key={cat.id}>
                        <Text style={[styles.trophyCatLabel, { color: cat.color }]}>{cat.label}</Text>
                        {catTrophies.map((t) => (
                          <View key={t.id} style={styles.trophyRow}>
                            <View style={[styles.trophyIconDot, { backgroundColor: t.color + '30', borderColor: t.color + '60' }]}>
                              <TrophyIcon name={t.icon} size={10} color={t.unlocked ? t.color : Colors.textMuted} />
                            </View>
                            <View style={styles.trophyTextCol}>
                              <Text style={[styles.trophyName, { color: t.unlocked ? Colors.textPrimary : Colors.textMuted }]} numberOfLines={1}>
                                {t.label}
                              </Text>
                              <Text style={styles.trophyCond} numberOfLines={1}>{t.condition}</Text>
                            </View>
                            {t.isBackend ? (
                              // Trophée de compte (serveur) : pas d'override dev possible,
                              // affiche uniquement le statut réel.
                              <View style={styles.trophySwitchWrap}>
                                <Ionicons
                                  name={t.unlocked ? 'checkmark-circle' : 'lock-closed'}
                                  size={16}
                                  color={t.unlocked ? t.color : Colors.textMuted}
                                />
                              </View>
                            ) : (
                              <View style={styles.trophySwitchWrap}>
                                {!t.naturalUnlocked && trophyOverrides[t.id] === true && (
                                  <Text style={styles.trophyOverrideTag}>DEV</Text>
                                )}
                                <Switch
                                  value={t.unlocked}
                                  onValueChange={(val) => setTrophyOverride(t.id, val === t.naturalUnlocked ? null : val)}
                                  trackColor={{ false: 'rgba(255,255,255,0.10)', true: t.color + 'AA' }}
                                  thumbColor={t.unlocked ? t.color : '#888'}
                                  style={styles.trophySwitch}
                                />
                              </View>
                            )}
                          </View>
                        ))}
                      </View>
                    );
                  })}
                </DevSection>

                {/* ── NOTIFICATIONS ── */}
                <DevSection title="Notifications" icon="notifications">
                  <Text style={styles.devHint}>Déclenche une notification de test dans 3 secondes. Passe l'app en arrière-plan.</Text>
                  <View style={styles.devBtnRow}>
                    <DevBtn label="Notif Orange" onPress={() => runNotifTest('orange')} disabled={simLoading} flex variant="orange" />
                    <DevBtn label="Notif Violette" onPress={() => runNotifTest('violet')} disabled={simLoading} flex variant="violet" />
                  </View>
                </DevSection>

                {/* ── RESET / DANGER ZONE ── */}
                <DevSection title="Reset" icon="refresh">
                  <DevBtn label="Reset quota XP quotidien" onPress={handleResetDailyXP} disabled={simLoading} fullWidth />
                  <Text style={styles.devHint}>Décale les séances d'aujourd'hui à hier, relance le gain d'XP.</Text>
                  <DevBtn label="Effacer les logs DEBUG" onPress={handleClearDebug} disabled={simLoading} variant="destructive" fullWidth />
                  <Text style={styles.devHint}>Supprime uniquement les logs [DEBUG], les vraies séances sont conservées.</Text>
                </DevSection>

                {simLoading && (
                  <View style={styles.devLoader}>
                    <ActivityIndicator size="small" color={Colors.gold} />
                    <Text style={styles.devLoaderText}>Opération en cours…</Text>
                  </View>
                )}
                {!!simFeedback && !simLoading && (
                  <Text style={styles.devFeedback}>{simFeedback}</Text>
                )}

                {/* ── VERROUILLAGE ── */}
                <View style={styles.devLockDivider} />
                <TouchableOpacity accessibilityRole="button"
                  style={styles.devLockBtn}
                  onPress={handleLockDevSection}
                  activeOpacity={0.75}
                >
                  <Ionicons name="lock-closed-outline" size={14} color={Colors.textMuted} />
                  <Text style={styles.devLockText}>Quitter et reverrouiller le mode développeur</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}

        {/* ═══ CENTRE D'AIDE & TUTORIEL ════════════════════════════════════════ */}
        <SectionLabel label="Aide et tutoriel" />

        {/* Rejouer l'intégralité */}
        <TouchableOpacity accessibilityRole="button" style={styles.tutReplayBtn} onPress={handleReplayFull} activeOpacity={0.82}>
          <View style={styles.tutReplayIcon}>
            <Ionicons name="play-circle" size={22} color={Colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.tutReplayTitle}>Revoir tout le tutoriel</Text>
            <Text style={styles.tutReplaySub}>{TUTORIAL_CHAPTERS.length} chapitres, de l'accueil aux réglages</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={Colors.chevron} />
        </TouchableOpacity>

        {/* Chapitres individuels, repliés par défaut */}
        <SettingsGroup>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ expanded: chaptersOpen }}
            onPress={() => setChaptersOpen((v) => !v)}
            activeOpacity={0.75}
          >
            <View style={[styles.row, chaptersOpen && styles.rowSep]}>
              <View style={styles.rowLabelWrap}>
                <Text style={styles.rowLabel}>Revoir un chapitre</Text>
              </View>
              <Ionicons name={chaptersOpen ? 'chevron-up' : 'chevron-down'} size={16} color={Colors.chevron} />
            </View>
          </TouchableOpacity>
          {chaptersOpen && TUTORIAL_CHAPTERS.map((chapter, idx) => (
            <TouchableOpacity accessibilityRole="button"
              key={chapter.id}
              onPress={() => handleReplayChapter(chapter)}
              activeOpacity={0.75}
            >
              <View style={[styles.row, idx < TUTORIAL_CHAPTERS.length - 1 && styles.rowSep]}>
                <View style={[styles.tutChapIcon, { backgroundColor: Colors.primary + '14' }]}>
                  <Ionicons name={chapter.icon} size={14} color={Colors.primary} />
                </View>
                <View style={styles.rowLabelWrap}>
                  <Text style={styles.rowLabel}>{chapter.title}</Text>
                  <Text style={styles.rowSub}>Chapitre {idx + 1} · {chapter.steps.length} étapes</Text>
                </View>
                <Ionicons name="chevron-forward" size={14} color={Colors.chevron} />
              </View>
            </TouchableOpacity>
          ))}
        </SettingsGroup>

        {/* ─── Déconnexion ──────────────────────────────────────────────────── */}
        <TouchableOpacity accessibilityRole="button" style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.7}>
          <Ionicons name="log-out-outline" size={17} color={Colors.textPrimary} style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Se déconnecter</Text>
        </TouchableOpacity>

        {/* ─── Suppression définitive du compte ────────────────────────────── */}
        <TouchableOpacity accessibilityRole="button" style={styles.deleteAccountBtn} onPress={() => setDeleteModal1(true)} activeOpacity={0.7}>
          <Ionicons name="trash-outline" size={15} color={Colors.error} style={{ marginRight: 8 }} />
          <Text style={styles.deleteAccountText}>Supprimer le compte</Text>
        </TouchableOpacity>

        <View style={{ height: 48 }} />
      </ScrollView>

      {activeChapterId === 'settings' && (
        <TutorialOverlay navigation={navigation} />
      )}

      {/* ─── Popup "Bienvenue à bord !" — fin du tutoriel ─────────────────── */}
      <Modal visible={welcomeModal} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setWelcomeModal(false)}>
        <View style={styles.dmBackdrop}>
          <View style={[styles.dmCard, styles.welcomeCard]}>
            <View style={styles.welcomeIconWrap}>
              <Ionicons name="rocket-outline" size={30} color={Colors.secondaryAccent} />
            </View>
            <Text style={styles.dmTitle}>Bienvenue à bord !</Text>
            <Text style={styles.dmBody}>
              Pour maximiser tes entraînements, commence par personnaliser ton profil.
            </Text>
            <TouchableOpacity accessibilityRole="button"
              style={styles.welcomeBtn}
              onPress={() => { setWelcomeModal(false); navigation.navigate('EditProfile'); }}
              activeOpacity={0.82}
            >
              <Ionicons name="create-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.welcomeBtnTxt}>Personnaliser mon profil</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button"
              style={styles.dmBackBtn}
              onPress={() => setWelcomeModal(false)}
              activeOpacity={0.75}
            >
              <Text style={styles.dmBackTxt}>Plus tard</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ─── Popup 1 : Avertissement de pertes ────────────────────────────── */}
      <Modal visible={deleteModal1} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setDeleteModal1(false)}>
        <View style={styles.dmBackdrop}>
          <View style={styles.dmCard}>
            <View style={styles.dmIconWrap}>
              <Ionicons name="warning-outline" size={28} color={Colors.destructive} />
            </View>
            <Text style={styles.dmTitle}>Supprimer ton compte ?</Text>
            <Text style={styles.dmBody}>
              Ta progression, tes statistiques, tes trophées, tes amis et ton rang seront effacés.{'\n\n'}Cette action est définitive.
            </Text>
            <TouchableOpacity accessibilityRole="button" style={styles.dmKeepBtn} onPress={() => setDeleteModal1(false)} activeOpacity={0.82}>
              <Ionicons name="shield-checkmark-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.dmKeepTxt}>Conserver mon compte</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button"
              style={styles.dmContinueBtn}
              onPress={() => { setDeleteModal1(false); setDeleteModal2(true); }}
              activeOpacity={0.75}
            >
              <Text style={styles.dmContinueTxt}>Continuer la suppression</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ─── Popup 2 : Confirmation finale ────────────────────────────────── */}
      <Modal visible={deleteModal2} transparent animationType="fade" statusBarTranslucent onRequestClose={() => !deleteLoading && setDeleteModal2(false)}>
        <View style={styles.dmBackdrop}>
          <View style={[styles.dmCard, styles.dmCardFinal]}>
            <View style={styles.dmIconFinalWrap}>
              <Ionicons name="trash-outline" size={28} color={Colors.destructive} />
            </View>
            <Text style={styles.dmTitle}>Supprimer définitivement ?</Text>
            <Text style={styles.dmBody}>
              Toutes tes données seront effacées de nos serveurs. Cette action ne peut pas être annulée.
            </Text>
            <TouchableOpacity accessibilityRole="button"
              style={[styles.dmDestroyBtn, deleteLoading && { opacity: 0.7 }]}
              onPress={doDeleteAccount}
              disabled={deleteLoading}
              activeOpacity={0.82}
            >
              {deleteLoading
                ? <ActivityIndicator size="small" color="#fff" />
                : (
                  <>
                    <Ionicons name="trash-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.dmDestroyTxt}>Supprimer mon compte</Text>
                  </>
                )
              }
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button"
              style={styles.dmBackBtn}
              onPress={() => setDeleteModal2(false)}
              disabled={deleteLoading}
              activeOpacity={0.75}
            >
              <Text style={styles.dmBackTxt}>Retour</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <InfoModal
        visible={!!infoModal}
        icon={infoModal?.destructive ? 'alert-circle-outline' : 'information-circle-outline'}
        title={infoModal?.title}
        body={infoModal?.body}
        destructive={infoModal?.destructive}
        onClose={() => setInfoModal(null)}
      />

      <ConfirmModal
        visible={healthModal}
        icon="body-outline"
        title="Effacer tes données physiques ?"
        body="Ton poids, ton poids cible, ta taille, ton âge, ton sexe, ta date de naissance et toutes tes pesées seront effacés, et ton accord retiré. Tes séances et ta progression restent. Cette action est définitive."
        confirmLabel="Effacer"
        destructive
        onConfirm={handleDeleteHealth}
        onCancel={() => setHealthModal(false)}
      />

      <ConfirmModal
        visible={logoutConfirmVisible}
        icon="log-out-outline"
        title="Se déconnecter ?"
        body="Ta progression reste enregistrée. Tu la retrouveras en te reconnectant."
        confirmLabel="Se déconnecter"
        onConfirm={confirmLogout}
        onCancel={() => setLogoutConfirmVisible(false)}
      />

      <ConfirmModal
        visible={clearDebugConfirmVisible}
        icon="trash-outline"
        title="Effacer les logs DEBUG"
        body="Les vraies séances restent intactes."
        confirmLabel="Effacer"
        destructive
        onConfirm={confirmClearDebug}
        onCancel={() => setClearDebugConfirmVisible(false)}
      />
    </View>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionLabel({ label }) {
  return <Text style={styles.sectionLabel}>{label.toUpperCase()}</Text>;
}

function SettingsGroup({ children }) {
  return <View style={styles.group}>{children}</View>;
}

function SettingsRow({ label, children, last, chevron, onPress }) {
  const Inner = (
    <View style={[styles.row, !last && styles.rowSep]}>
      <View style={styles.rowLabelWrap}>
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      <View style={styles.rowRight}>
        {children}
        {chevron && <Ionicons name="chevron-forward" size={16} color={Colors.chevron} style={{ marginLeft: 6 }} />}
      </View>
    </View>
  );
  if (onPress) {
    return (
      <TouchableOpacity accessibilityRole={chevron ? 'link' : 'button'} accessibilityLabel={label} onPress={onPress} activeOpacity={0.7}>
        {Inner}
      </TouchableOpacity>
    );
  }
  return Inner;
}

function SegBtn({ label, active, onPress }) {
  return (
    <TouchableOpacity accessibilityRole="radio" accessibilityState={{ checked: active }} onPress={onPress} style={[styles.seg, active && styles.segActive]} activeOpacity={0.8}>
      <Text style={[styles.segText, active && styles.segTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

// Section repliable de la console God Mode — chaque nouvel outil se range
// dans une section existante ou en ouvre une nouvelle, sans jamais allonger
// un mur de boutons toujours visible. `defaultOpen` réservé aux sections les
// plus consultées (Progression) ; toutes les autres démarrent repliées.
function DevSection({ title, icon, badge, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <View style={styles.devSectionWrap}>
      <TouchableOpacity accessibilityRole="button" style={styles.devSectionHeader} onPress={() => setOpen((v) => !v)} activeOpacity={0.75}>
        <View style={styles.devSectionHeaderLeft}>
          <Ionicons name={icon} size={13} color="rgba(255,215,0,0.65)" />
          <Text style={styles.devSectionTitle}>{title.toUpperCase()}</Text>
          {badge && (
            <View style={styles.devSectionBadge}>
              <Text style={styles.devSectionBadgeTxt}>{badge}</Text>
            </View>
          )}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color="rgba(255,215,0,0.5)" />
      </TouchableOpacity>
      {open && <View style={styles.devSectionBody}>{children}</View>}
    </View>
  );
}

function DevStat({ label, value }) {
  return (
    <View style={styles.devStatItem}>
      <Text style={styles.devStatValue}>{value}</Text>
      <Text style={styles.devStatLabel}>{label}</Text>
    </View>
  );
}

function DevBtn({ label, onPress, disabled, variant = 'default', flex, fullWidth }) {
  const isDestructive = variant === 'destructive';
  const isDim         = variant === 'dim';
  const isOrange      = variant === 'orange';
  const isViolet      = variant === 'violet';
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} disabled={disabled} activeOpacity={0.75}
      style={[styles.devBtn, flex && { flex: 1 }, fullWidth && { alignSelf: 'stretch' },
        isDestructive && styles.devBtnDestructive, isDim && styles.devBtnDim,
        isOrange && styles.devBtnOrange, isViolet && styles.devBtnViolet,
        disabled && styles.devBtnDisabled]}>
      <Text style={[styles.devBtnText,
        isDestructive && styles.devBtnTextDestructive, isDim && styles.devBtnTextDim,
        isOrange && styles.devBtnTextOrange, isViolet && styles.devBtnTextViolet,
        disabled && styles.devBtnTextDisabled]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const APP_VERSION = expoConfig.version;

const styles = StyleSheet.create({
  webNotice: { flex: 1, color: Colors.textSecondary, fontSize: 13.5, lineHeight: 20 },
  root:          { flex: 1, backgroundColor: Colors.bgAbyss },
  scroll:        { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 8 },

  sectionLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: 24, marginBottom: 8, marginLeft: 4 },

  group:   { backgroundColor: GRP_BG, borderRadius: 14, borderWidth: 1, borderColor: GRP_BDR, overflow: 'hidden' },
  row:     { flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingHorizontal: 16, paddingVertical: 10 },
  rowSep:  { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: SEP },
  rowLabelWrap: { flex: 1, marginRight: 12 },
  rowLabel:     { color: Colors.textPrimary, fontSize: 14, fontWeight: '500' },
  rowSub:       { color: Colors.textSecondary, fontSize: 13, fontWeight: '400', marginTop: 2, lineHeight: 18 },
  rowRight:     { flexDirection: 'row', alignItems: 'center' },
  valueText:    { color: Colors.textMuted, fontSize: 14, fontWeight: '500' },
  updateBlock:  { paddingHorizontal: 16, paddingBottom: 14, gap: 8 },
  updateBtn:    {
    minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: Colors.separator,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14,
  },
  updateBtnTxt: { color: Colors.primary, fontSize: 14, fontWeight: '700' },
  updateMsg:    { color: Colors.textSecondary, fontSize: 13, lineHeight: 18 },

  segRow:        { flexDirection: 'row', gap: 6 },

  // ── Parrainage ──
  referralRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  referralCode: {
    color: Colors.gold, fontSize: 14, fontWeight: '800', letterSpacing: 1.2,
  },
  referralShareBtn: {
    width: 32, height: 32, borderRadius: 10,
    backgroundColor: 'rgba(254,116,57,0.12)',
    borderWidth: 1, borderColor: 'rgba(254,116,57,0.30)',
    justifyContent: 'center', alignItems: 'center',
  },
  referralHint: {
    color: Colors.textMuted, fontSize: 11, lineHeight: 16,
    marginTop: 8, marginHorizontal: 4,
  },
  seg:           { minHeight: 36, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: GRP_BDR, backgroundColor: 'rgba(255,255,255,0.04)' },
  segActive:     { backgroundColor: Colors.primary, borderColor: Colors.primary },
  segText:       { color: Colors.textSecondary, fontSize: 14, fontWeight: '700' },
  segTextActive: { color: '#fff' },

  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 12, gap: 8 },
  themeItem: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 2, borderRadius: 12, borderWidth: 1.5, borderColor: 'transparent', position: 'relative', flexBasis: '30%', flexGrow: 1 },
  themeItemSel:    { backgroundColor: 'rgba(255,255,255,0.07)', borderColor: 'rgba(255,255,255,0.25)' },
  themeSwatch:     { width: 36, height: 36, borderRadius: 18, marginBottom: 6, alignItems: 'center', justifyContent: 'center' },
  themeSwatchLocked: { opacity: 0.45 },
  themeCheck:      { position: 'absolute', top: 6, right: 6, width: 18, height: 18, borderRadius: 9, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: Colors.bgDeep2 },
  themeLabel:      { color: Colors.textSecondary, fontSize: 12, fontWeight: '600', textAlign: 'center', lineHeight: 15 },
  themeReq:        { color: Colors.textMuted, fontSize: 11, fontWeight: '600', marginTop: 2 },
  themeSpecialHint: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 6,
    paddingHorizontal: 12, paddingBottom: 12, paddingTop: 2,
  },
  themeSpecialHintTxt: { flex: 1, color: Colors.textSecondary, fontSize: 13, lineHeight: 18 },

  // ── God Mode console ───────────────────────────────────────────────────────
  devConsole: { marginTop: 10, backgroundColor: GOLD_BG, borderRadius: 16, borderWidth: 1, borderColor: GOLD_BDR, padding: 16, gap: 12 },

  devHeader:     { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: GOLD_BDR },
  devHeaderText: { color: Colors.gold, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, flex: 1 },
  devLiveBadge:  { flexDirection: 'row', alignItems: 'center', gap: 4 },
  devLiveDot:    { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.success },
  devLiveText:   { color: Colors.success, fontSize: 9, fontWeight: '800', letterSpacing: 1 },

  devStats:     { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 10, padding: 12 },
  devStatItem:  { alignItems: 'center' },
  devStatValue: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800' },
  devStatLabel: { color: Colors.textMuted, fontSize: 9, fontWeight: '600', marginTop: 2, letterSpacing: 0.5 },

  devSectionWrap: {
    marginTop: 10, borderRadius: 12, borderWidth: 1, borderColor: GOLD_BDR,
    backgroundColor: 'rgba(0,0,0,0.2)', overflow: 'hidden',
  },
  devSectionHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 11,
  },
  devSectionHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  devSectionTitle:{ color: 'rgba(255,215,0,0.75)', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  devSectionBadge: {
    backgroundColor: 'rgba(254,116,57,0.18)', borderWidth: 1, borderColor: 'rgba(254,116,57,0.4)',
    borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1,
  },
  devSectionBadgeTxt: { color: Colors.primary, fontSize: 9, fontWeight: '800' },
  devSectionBody: { paddingHorizontal: 12, paddingBottom: 14, gap: 10 },
  devSubDivider: { height: StyleSheet.hairlineWidth, backgroundColor: GOLD_BDR, marginVertical: 2 },
  testTagBox: {
    backgroundColor: 'rgba(254,116,57,0.10)',
    borderWidth: 1, borderColor: 'rgba(254,116,57,0.35)',
    borderRadius: 10, paddingVertical: 10, alignItems: 'center',
  },
  testTagLabel: { color: 'rgba(255,215,0,0.6)', fontSize: 9.5, fontWeight: '800', letterSpacing: 1 },
  testTagValue: { color: Colors.primary, fontSize: 17, fontWeight: '800', marginTop: 3 },

  devInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  devInput: { flex: 1, height: 40, borderRadius: 10, borderWidth: 1, borderColor: GOLD_BDR, backgroundColor: 'rgba(0,0,0,0.35)', color: Colors.gold, fontSize: 15, fontWeight: '700', paddingHorizontal: 12 },
  devBtnRow: { flexDirection: 'row', gap: 8 },

  devBtn:            { height: 38, borderRadius: 10, borderWidth: 1, borderColor: GOLD_BDR, backgroundColor: 'rgba(255,215,0,0.10)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  devBtnDestructive: { borderColor: 'rgba(255,77,77,0.35)', backgroundColor: 'rgba(255,77,77,0.08)' },
  devBtnDim:         { borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.04)' },
  devBtnOrange:      { borderColor: 'rgba(255,107,0,0.40)', backgroundColor: 'rgba(255,107,0,0.10)' },
  devBtnViolet:      { borderColor: 'rgba(139,92,246,0.40)', backgroundColor: 'rgba(139,92,246,0.10)' },
  devBtnDisabled:    { opacity: 0.35 },

  devBtnText:            { color: Colors.gold, fontSize: 12, fontWeight: '700' },
  devBtnTextDestructive: { color: Colors.error },
  devBtnTextDim:         { color: Colors.textMuted },
  devBtnTextOrange:      { color: '#FF6B00' },
  devBtnTextViolet:      { color: Colors.rankViolet },
  devBtnTextDisabled:    { color: Colors.textMuted },

  devHint: { color: 'rgba(255,215,0,0.40)', fontSize: 10, fontWeight: '500', lineHeight: 14, marginTop: -4 },

  devLoader:     { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', paddingVertical: 4 },
  devLoaderText: { color: Colors.gold, fontSize: 12, fontWeight: '600' },
  devFeedback:   { color: Colors.success, fontSize: 12, fontWeight: '600', textAlign: 'center', paddingVertical: 4 },

  // ── Trophy panel ────────────────────────────────────────────────────────────
  trophyUltimateRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(0,0,0,0.22)', borderRadius: 10, padding: 10, marginBottom: 4 },
  trophyUltimateLabel: { flex: 1, fontSize: 12, fontWeight: '800' },
  trophyUltimateSub:   { fontSize: 11, fontWeight: '700' },

  trophyAccordionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: GOLD_BDR, backgroundColor: 'rgba(0,0,0,0.20)', marginTop: 4 },
  trophyAccordionLabel:  { color: 'rgba(255,215,0,0.55)', fontSize: 11, fontWeight: '700', flex: 1 },

  trophyCatLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8, marginTop: 8, marginBottom: 4, opacity: 0.7 },

  trophyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5, gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.05)' },
  trophyIconDot: { width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  trophyTextCol: { flex: 1 },
  trophyName:    { fontSize: 11, fontWeight: '700' },
  trophyCond:    { fontSize: 9, color: Colors.textMuted, fontWeight: '500', marginTop: 1 },
  trophySwitchWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  trophyOverrideTag: { fontSize: 8, fontWeight: '900', color: Colors.gold, backgroundColor: 'rgba(255,215,0,0.15)', borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 },
  trophySwitch: { transform: [{ scaleX: 0.75 }, { scaleY: 0.75 }] },

  devLockDivider: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.08)', marginTop: 8 },
  devLockBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', marginTop: 8 },
  devLockText:    { color: Colors.textMuted, fontSize: 12, fontWeight: '600' },

  // ── Tutorial help center ───────────────────────────────────────────────────
  tutReplayBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: 'rgba(254,116,57,0.08)',
    borderRadius: 14, borderWidth: 1,
    borderColor: 'rgba(254,116,57,0.22)',
    padding: 14, marginBottom: 10,
  },
  tutReplayIcon: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: 'rgba(254,116,57,0.14)',
    alignItems: 'center', justifyContent: 'center',
  },
  tutReplayTitle: { color: Colors.textPrimary, fontSize: 14, fontWeight: '700' },
  tutReplaySub:   { color: Colors.textSecondary, fontSize: 13, fontWeight: '500', marginTop: 2 },
  tutChapIcon: {
    width: 26, height: 26, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center', marginRight: 2,
  },

  // ── Logout ──────────────────────────────────────────────────────────────────
  logoutBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 28, minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: GRP_BDR, backgroundColor: 'rgba(255,255,255,0.05)' },
  logoutText: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },

  // ── Welcome modal (fin tutoriel) ─────────────────────────────────────────────
  welcomeCard:    { borderColor: 'rgba(110,106,240,0.30)' },
  welcomeIconWrap:{ width: 64, height: 64, borderRadius: 20, backgroundColor: 'rgba(110,106,240,0.12)', borderWidth: 1, borderColor: 'rgba(110,106,240,0.30)', justifyContent: 'center', alignItems: 'center', marginBottom: 18 },
  welcomeBtn:     { flexDirection: 'row', alignItems: 'center', width: '100%', height: 50, borderRadius: 13, backgroundColor: Colors.secondaryAccent, justifyContent: 'center', marginBottom: 10, shadowColor: Colors.secondaryAccent, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.40, shadowRadius: 12, elevation: 6 },
  welcomeBtnTxt:  { color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 0.2 },

  // ── Delete Account button ────────────────────────────────────────────────────
  deleteAccountBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 12, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(239,68,68,0.15)', backgroundColor: 'transparent' },
  deleteAccountText: { color: Colors.error, fontSize: 14, fontWeight: '700' },

  // ── Delete Account Modals ────────────────────────────────────────────────────
  dmBackdrop:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.82)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  dmCard:         { width: '100%', backgroundColor: Colors.bgDeep2, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(239,68,68,0.22)', padding: 28, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 16 }, shadowOpacity: 0.65, shadowRadius: 32, elevation: 20 },
  dmCardFinal:    { borderColor: 'rgba(220,38,38,0.35)' },
  dmIconWrap:     { width: 60, height: 60, borderRadius: 18, backgroundColor: 'rgba(239,68,68,0.10)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.25)', justifyContent: 'center', alignItems: 'center', marginBottom: 18 },
  dmIconFinalWrap:{ width: 60, height: 60, borderRadius: 18, backgroundColor: 'rgba(220,38,38,0.14)', borderWidth: 1, borderColor: 'rgba(220,38,38,0.35)', justifyContent: 'center', alignItems: 'center', marginBottom: 18 },
  dmTitle:        { color: Colors.textPrimary, fontSize: 19, fontWeight: '800', letterSpacing: -0.3, marginBottom: 12, textAlign: 'center' },
  dmBody:         { color: Colors.textSecondary, fontSize: 14, lineHeight: 21, textAlign: 'center', marginBottom: 26 },
  dmKeepBtn:      { flexDirection: 'row', alignItems: 'center', width: '100%', height: 50, borderRadius: 13, backgroundColor: Colors.primary, justifyContent: 'center', marginBottom: 10, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 6 },
  dmKeepTxt:      { color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 0.2 },
  dmContinueBtn:  { width: '100%', height: 44, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  dmContinueTxt:  { color: Colors.destructive, fontSize: 14, fontWeight: '600' },
  dmDestroyBtn:   { flexDirection: 'row', alignItems: 'center', width: '100%', height: 50, borderRadius: 13, backgroundColor: '#DC2626', justifyContent: 'center', marginBottom: 10, shadowColor: '#DC2626', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.45, shadowRadius: 12, elevation: 6 },
  dmDestroyTxt:   { color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 0.2 },
  dmBackBtn:      { width: '100%', height: 44, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  dmBackTxt:      { color: Colors.textMuted, fontSize: 14, fontWeight: '500' },
});
