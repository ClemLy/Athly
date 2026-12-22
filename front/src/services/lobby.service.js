import API from '../api/api';

// ─── Lobby Multi (Section VII) ────────────────────────────────────────────────

export async function createLobby() {
  const res = await API.post('/lobby/create');
  return res.data;
}

export async function getLobby(lobbyId) {
  const res = await API.get(`/lobby/${lobbyId}`);
  return res.data;
}

export async function inviteToLobby(lobbyId, friendId) {
  const res = await API.post(`/lobby/${lobbyId}/invite`, { friendId });
  return res.data;
}

export async function joinLobby(lobbyId) {
  const res = await API.post(`/lobby/${lobbyId}/join`);
  return res.data;
}

export async function readyLobby(lobbyId) {
  const res = await API.post(`/lobby/${lobbyId}/ready`);
  return res.data;
}

export async function unreadyLobby(lobbyId) {
  const res = await API.post(`/lobby/${lobbyId}/unready`);
  return res.data;
}

export async function finishLobby(lobbyId) {
  const res = await API.post(`/lobby/${lobbyId}/finish`);
  return res.data;
}

// Nouvel essai quand la réponse de fin s'est perdue (#226).
const RETRY_DELAYS_MS = [1000, 2000, 3000];
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * Termine ma séance Multi. Si la réponse se perd, relit le salon avant de
 * conclure : la fin a pu être enregistrée, et le bonus d'équipe avec.
 * @param {string} lobbyId
 * @param {string|null} myId
 * @param {() => boolean} [isCancelled] vrai si le joueur a choisi de ne plus attendre
 * @returns {Promise<object|null>} salon à jour, null si le bonus est hors d'atteinte
 *   (salon disparu, réseau toujours coupé, attente abandonnée)
 */
export async function finishLobbyReliably(lobbyId, myId, isCancelled = () => false) {
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      return (await finishLobby(lobbyId)).lobby;
    } catch (err) {
      if (err?.status === 403 || err?.status === 404) return null;
    }
    try {
      const res = await API.get(`/lobby/${lobbyId}`);
      const { lobby } = res.data;
      const me = lobby.members.find((m) => (m.user?._id ?? m.user) === myId);
      // Une copie du cache hors ligne ne dit rien de l'état actuel du salon.
      if (!res.fromCache && (lobby.status === 'completed' || me?.status === 'finished')) return lobby;
    } catch (err) {
      if (err?.status === 403 || err?.status === 404) return null;
    }
    if (attempt < RETRY_DELAYS_MS.length) await wait(RETRY_DELAYS_MS[attempt]);
    if (isCancelled()) return null;
  }
  return null;
}

// Quitter le salon ou la séance en cours (idempotent).
export async function leaveLobby(lobbyId) {
  const res = await API.post(`/lobby/${lobbyId}/leave`);
  return res.data;
}

// Invitations Multi en attente, visibles dans l'app même sans notification.
export async function getLobbyInvites() {
  const res = await API.get('/lobby/invites');
  return res.data;
}

export async function declineLobbyInvite(lobbyId) {
  const res = await API.post(`/lobby/${lobbyId}/decline`);
  return res.data;
}
