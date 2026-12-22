import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { AppState } from 'react-native';
import { listLogs, addLog, removeLog, totalSyncableXP, addRitualLog, addBonusXpLog, addQuestRewards, logsCloud } from '../services';
import { syncXp, retryPendingXpSync } from '../services';
import { maintainHistory } from '../services/historyRecovery.service';
import { getErrorMessage } from '../utils/errorMessages';
import { withoutDebugLogs } from '../utils/debugLogs';

// Context global pour l'historique des séances finalisées (logs).
// Source de vérité unique pour StatsScreen, ExerciseStatsScreen, ProfileScreen.

const WorkoutLogsContext = createContext(null);

export function WorkoutLogsProvider({ children }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const appState = useRef(AppState.currentState);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let list = await listLogs();
      setItems(list);
      // Historique sauvegardé dans le compte : sur un nouvel appareil (rien en
      // local), on attend sa restauration (silhouettes) plutôt que d'afficher
      // "Prêt à démarrer" à un habitué. Sinon l'écran s'affiche tout de suite
      // et se met à jour si un autre appareil a ajouté des séances.
      if (list.length > 0) setLoading(false);
      const merged = await logsCloud.pullAndMerge();
      // Sauvegarde joignable : séances perdues avant elle, doublons, XP déjà
      // gagnée sur le compte (voir historyRecovery.service.js).
      const recovered = merged ? await maintainHistory(merged.meta) : false;
      if (merged?.changed || recovered) {
        list = await listLogs();
        setItems(list);
      }
      // Check-up de cohérence au démarrage (Section X) : pousse le total XP
      // local vers le backend, fire-and-forget — voir xpSync.service.js.
      syncXp(totalSyncableXP(list));
    } catch (e) {
      setError(getErrorMessage(e, 'Tes données n\'ont pas pu être chargées.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Pas de détection réseau active dans ce projet (pas de NetInfo) : le retour
  // au premier plan de l'app est le proxy le plus proche de "le réseau est
  // peut-être revenu" — ne retente que si un sync précédent a échoué
  // (isXpSynced: false), pour ne pas spammer l'API à chaque changement d'onglet.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (appState.current.match(/inactive|background/) && nextState === 'active') {
        retryPendingXpSync(totalSyncableXP(items));
        // Retour au premier plan : séances faites sur un autre appareil, et
        // envoi de ce qui n'a pas pu partir hors ligne.
        logsCloud.pullAndMerge().then(async (merged) => {
          const recovered = merged ? await maintainHistory(merged.meta) : false;
          if (merged?.changed || recovered) setItems(await listLogs());
        });
      }
      appState.current = nextState;
    });
    return () => subscription.remove();
  }, [items]);

  const create = useCallback(async (log) => {
    const item = await addLog(log);
    // Insertion en tête (logs triés par date desc)
    let newTotal;
    setItems((prev) => {
      const next = [item, ...prev];
      newTotal = totalSyncableXP(next);
      return next;
    });
    // Événement clé (Section X) : fin de séance (solo ou Multi) — sync fire-and-forget.
    syncXp(newTotal);
    return item;
  }, []);

  const remove = useCallback(async (id) => {
    await removeLog(id);
    setItems(await listLogs());
  }, []);

  // XP affichée = XP du compte côté serveur : sans l'XP des entrées des outils
  // de test, comme le calcul du serveur (utils/accountXp.js).
  const totalXP = useMemo(() => totalSyncableXP(items), [items]);

  // Les entrées des outils de test (utils/debugLogs.js) restent sur l'appareil :
  // ni historique, ni séries, ni XP affichée.
  const realItems = useMemo(() => withoutDebugLogs(items), [items]);

  // sessionLogs : séances uniquement (pas de quêtes, pas de rituels, pas de bonus) — pour l'historique.
  const sessionLogs = useMemo(
    () => realItems.filter((l) => l.type !== 'quest_reward' && l.type !== 'ritual' && l.type !== 'item_bonus'),
    [realItems],
  );

  // activityLogs : toute activité valide pour le streak (pas de quêtes, pas de bonus, pas de shortSession).
  // item_bonus (objet consommé, bonus de groupe) ne doit jamais compter comme une séance.
  const activityLogs = useMemo(
    () => realItems.filter((l) => l.type !== 'quest_reward' && l.type !== 'item_bonus' && !l.shortSession),
    [realItems],
  );

  const clearAll = useCallback(() => {
    setItems([]);
    setError(null);
  }, []);

  const addRitual = useCallback(async (ritualId, ritualLabel, durationSeconds, xpEarned) => {
    const item = await addRitualLog(ritualId, ritualLabel, durationSeconds, xpEarned);
    if (!item) return null;
    let newTotal;
    setItems((prev) => {
      const next = [item, ...prev];
      newTotal = totalSyncableXP(next);
      return next;
    });
    syncXp(newTotal);
    return item;
  }, []);

  // XP réellement ajoutée : 0 pour une quête déjà récompensée aujourd'hui.
  const addQuestXp = useCallback(async (day, rewards) => {
    const added = await addQuestRewards(day, rewards);
    if (added.length === 0) return 0;
    let newTotal;
    setItems((prev) => {
      const next = [...added, ...prev];
      newTotal = totalSyncableXP(next);
      return next;
    });
    syncXp(newTotal);
    return totalSyncableXP(added);
  }, []);

  // Synchronise l'XP/niveau affiché localement (Profil, Accueil) avec un gain
  // accordé côté backend hors séance : objet d'inventaire consommé, bonus de
  // streak de groupe... Voir addBonusXpLog (stats.service.js).
  const addBonusXp = useCallback(async (source, xpEarned) => {
    const item = await addBonusXpLog(source, xpEarned);
    if (!item) return null;
    let newTotal;
    setItems((prev) => {
      const next = [item, ...prev];
      newTotal = totalSyncableXP(next);
      return next;
    });
    // Événement clé (Section X) : bonus XP (ex: bonus de groupe Multi) — sync fire-and-forget.
    syncXp(newTotal);
    return item;
  }, []);

  const value = useMemo(
    () => ({ items, sessionLogs, activityLogs, loading, error, refresh, create, remove, addRitual, addQuestXp, addBonusXp, totalXP, clearAll }),
    [items, sessionLogs, activityLogs, loading, error, refresh, create, remove, addRitual, addQuestXp, addBonusXp, totalXP, clearAll],
  );

  return (
    <WorkoutLogsContext.Provider value={value}>
      {children}
    </WorkoutLogsContext.Provider>
  );
}

export function useWorkoutLogs() {
  const ctx = useContext(WorkoutLogsContext);
  if (!ctx) {
    throw new Error('useWorkoutLogs must be used inside <WorkoutLogsProvider>');
  }
  return ctx;
}
