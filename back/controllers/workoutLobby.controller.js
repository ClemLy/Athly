'use strict';

const mongoose      = require('mongoose');
const WorkoutLobby  = require('../models/WorkoutLobby');
const User          = require('../models/User');
const Friendship    = require('../models/Friendship');
const { noContactIds } = require('../services/block.service');
const { sendPushToUser } = require('../services/push.service');
const { checkAndUnlockAchievements } = require('./reward.controller');
const { checkAndUnlockTitles } = require('./title.controller');

const { MAX_MEMBERS } = WorkoutLobby;
// Une invitation non acceptée expire au bout de 2 h (lobby certainement abandonné).
const INVITE_TTL_MS = 2 * 60 * 60 * 1000;
const MEMBER_PUBLIC_FIELDS = 'pseudo level rank equippedFrame';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function createError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// Bonus XP Multi (Section VII) : généreux à dessein — assembler un groupe de
// 5 est rare, ça doit vraiment valoir le coup (2 joueurs → 15%, 3 → 25%,
// 4 → 35%, 5 → 50%). Table plutôt que formule linéaire pour garder des
// paliers ronds et un gros saut au dernier membre.
// Index = nombre de membres.
const MULTI_BONUS_BY_COUNT = [0, 0, 0.15, 0.25, 0.35, 0.50];

async function populateLobby(lobby) {
  await lobby.populate('members.user', MEMBER_PUBLIC_FIELDS);
  return lobby;
}

// ─── Écritures du salon ───────────────────────────────────────────────────────
// Plusieurs joueurs agissent en même temps sur le même salon : chaque écriture
// porte ses conditions dans son filtre. Ne jamais lire le salon, le modifier en
// mémoire puis appeler save() (voir docs/CONCURRENCE-MULTI.md).

/** Ajoute un membre s'il reste une place. null si le salon a changé entre-temps. */
function addMember(lobbyId, userId, status) {
  return WorkoutLobby.findOneAndUpdate(
    {
      _id: lobbyId,
      status: 'waiting',
      'members.0': { $exists: true },
      [`members.${MAX_MEMBERS - 1}`]: { $exists: false },
      'members.user': { $ne: userId },
    },
    {
      $push: { members: { user: userId, status } },
      $inc: { memberCount: 1 },
      $pull: { invitedUsers: { user: userId } },
    },
    { returnDocument: 'after' },
  );
}

/** Change le statut d'un membre tant que le salon est dans l'état attendu. */
function setMemberStatus(lobbyId, userId, lobbyStatus, status) {
  return WorkoutLobby.findOneAndUpdate(
    { _id: lobbyId, status: lobbyStatus, 'members.user': userId },
    { $set: { 'members.$.status': status } },
    { returnDocument: 'after' },
  );
}

/** Démarre la séance si au moins deux membres sont là et tous prêts. */
function startIfReady(lobbyId) {
  return WorkoutLobby.updateOne(
    {
      _id: lobbyId,
      status: 'waiting',
      'members.1': { $exists: true },
      members: { $not: { $elemMatch: { status: { $ne: 'ready' } } } },
    },
    { $set: { status: 'active' } },
  );
}

/** Pourquoi un joueur ne peut pas entrer dans le salon. */
function joinError(lobby) {
  if (!lobby) return createError("Cette séance Multi n'existe plus.", 404);
  if (lobby.status !== 'waiting') return createError("Cette séance Multi a déjà commencé.", 422);
  return createError("Cette séance Multi est complète (5 participants maximum).", 422);
}

/**
 * Entre dans le salon, ou met à jour son statut si le joueur y est déjà.
 * @param {string|null} status null : ne change pas le statut d'un membre présent
 */
async function enterLobby(lobbyId, userId, status) {
  const lobby = await WorkoutLobby.findById(lobbyId);
  if (!lobby || lobby.status !== 'waiting') throw joinError(lobby);

  const isMember = (l) => l.members.some((m) => m.user.toString() === userId);
  if (!isMember(lobby)) {
    if (!(await canJoinLobby(lobby, userId))) {
      throw createError("Cette séance Multi est réservée aux amis de ses participants.", 403);
    }
    const joined = await addMember(lobbyId, userId, status || 'waiting');
    if (joined) return joined;
    // Refusé : salon complet, démarré ou supprimé, ou double appui déjà traité.
    const current = await WorkoutLobby.findById(lobbyId);
    if (!current || !isMember(current)) throw joinError(current);
    if (!status) return current;
  } else if (!status) {
    return lobby;
  }
  const updated = await setMemberStatus(lobbyId, userId, 'waiting', status);
  if (!updated) throw joinError(await WorkoutLobby.findById(lobbyId));
  return updated;
}

/**
 * Auto-progresse tout membre "bot" de test (voir simulateLobbyInvite dans
 * debug.controller.js) vers `status` : miroir instantané de l'action de
 * l'utilisateur réel, pour tester le flux complet du Lobby Multi en solo
 * sans second compte/appareil. N'affecte jamais les membres humains.
 */
async function progressBots(lobby, status) {
  const bots = await User.find({ _id: { $in: lobby.members.map((m) => m.user) }, isTestBot: true }).select('_id');
  if (bots.length === 0) return;
  await WorkoutLobby.updateOne(
    { _id: lobby._id },
    { $set: { 'members.$[bot].status': status } },
    { arrayFilters: [{ 'bot.user': { $in: bots.map((b) => b._id) } }] },
  );
}

/**
 * Un lobby n'est rejoignable que par un ami accepté d'au moins un membre
 * actuel (c'est le cercle que `inviteToLobby` peut atteindre). Sans ce
 * contrôle, n'importe quel compte connaissant l'identifiant d'un lobby
 * pouvait s'y inviter seul et voir le pseudo de ses membres.
 */
async function canJoinLobby(lobby, userId) {
  const memberIds = lobby.members.map((m) => m.user);
  return Friendship.exists({
    status: 'accepted',
    $or: [
      { requester: userId, recipient: { $in: memberIds } },
      { recipient: userId, requester: { $in: memberIds } },
    ],
  });
}

/**
 * Clôture le lobby si TOUS ses membres restants ont fini : passage atomique
 * 'active' → 'completed' (un seul appel peut le faire, donc compteurs et
 * trophées ne sont distribués qu'une fois), bonus XP figé, compteur
 * totalMultiSessions incrémenté, trophées et titres vérifiés.
 * Appelé par finishLobby (le dernier termine) et leaveLobby (le dernier
 * retardataire s'en va).
 */
async function closeLobbyIfDone(lobbyId) {
  const closed = await WorkoutLobby.findOneAndUpdate(
    {
      _id: lobbyId,
      status: 'active',
      'members.0': { $exists: true },
      members: { $not: { $elemMatch: { status: { $ne: 'finished' } } } },
    },
    // Bonus calculé dans l'écriture : le nombre de membres est celui de la clôture.
    [{ $set: {
      status: 'completed',
      memberCount: { $size: '$members' },
      xpBonusPercent: { $arrayElemAt: [MULTI_BONUS_BY_COUNT, { $size: '$members' }] },
    } }],
    { returnDocument: 'after', updatePipeline: true },
  );
  const unlocked = {};
  const titles = {};
  if (!closed) return { closed: null, unlocked, titles };

  // Best-effort : les trophées/titres ne doivent jamais faire échouer la clôture.
  try {
    // Incrémente le compteur AVANT de vérifier les trophées gradués
    // (MULTI_SESSIONS_5 / MULTI_SESSIONS_30), sinon le seuil serait
    // évalué sur l'ancienne valeur.
    await User.updateMany(
      { _id: { $in: closed.members.map((m) => m.user) } },
      { $inc: { totalMultiSessions: 1 } },
    );
    const results = await Promise.all(
      closed.members.map((m) => checkAndUnlockAchievements(m.user.toString())),
    );
    closed.members.forEach((m, i) => { unlocked[m.user.toString()] = results[i]; });

    const titleResults = await Promise.all(
      closed.members.map((m) => checkAndUnlockTitles(m.user.toString())),
    );
    closed.members.forEach((m, i) => { titles[m.user.toString()] = titleResults[i]; });
  } catch (_) {
    // ignore — la clôture du lobby ne doit pas dépendre des trophées/titres.
  }
  return { closed, unlocked, titles };
}

function serializeLobby(lobby) {
  const plain = lobby.toObject();
  return {
    _id:            plain._id,
    creatorId:      plain.creatorId,
    status:         plain.status,
    creationDate:   plain.creationDate,
    memberCount:    plain.memberCount,
    xpBonusPercent: plain.xpBonusPercent,
    members: plain.members.map((m) => ({
      user:   m.user,
      status: m.status,
    })),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// createLobby  POST /api/lobby/create
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Crée un salon de séance Multi au statut 'waiting', avec le créateur comme
 * premier membre (statut 'waiting' — il doit lui aussi passer 'ready').
 */
exports.createLobby = async (req, res, next) => {
  try {
    const myId = req.user.id;

    const lobby = await WorkoutLobby.create({
      creatorId: myId,
      members:   [{ user: myId, status: 'waiting' }],
      memberCount: 1,
      status: 'waiting',
    });

    await populateLobby(lobby);

    return res.status(201).json({ success: true, lobby: serializeLobby(lobby) });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// getLobby  GET /api/lobby/:id
// ─────────────────────────────────────────────────────────────────────────────

/** Consultation de l'état courant du lobby — pollée par le front (pas de websocket). */
exports.getLobby = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return next(createError("Cette séance Multi n'existe plus.", 400));

    const lobby = await WorkoutLobby.findById(id);
    if (!lobby) return next(createError("Cette séance Multi n'existe plus.", 404));

    const myId = req.user.id;
    if (!lobby.members.some((m) => m.user.toString() === myId)) {
      return next(createError("Tu ne fais pas partie de cette séance Multi.", 403));
    }

    await populateLobby(lobby);
    return res.status(200).json({ success: true, lobby: serializeLobby(lobby) });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// inviteToLobby  POST /api/lobby/:id/invite
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Envoie une VRAIE notification push à un ami pour l'inviter à rejoindre le
 * lobby — ne l'ajoute pas comme membre (il rejoint lui-même via /join en
 * ouvrant la notification, comme pour le bouton Secouer).
 *
 * Sécurités : seul un membre du lobby peut inviter ; seul un ami accepté peut
 * être invité ; le lobby doit encore accepter des membres (waiting, < 5).
 */
exports.inviteToLobby = async (req, res, next) => {
  try {
    const myId = req.user.id;
    const { id } = req.params;
    const { friendId } = req.body;

    if (!isValidId(id)) return next(createError("Cette séance Multi n'existe plus.", 400));
    if (!friendId || !isValidId(friendId)) return next(createError("Choisis un ami à inviter.", 400));

    const lobby = await WorkoutLobby.findById(id);
    if (!lobby) return next(createError("Cette séance Multi n'existe plus.", 404));

    if (!lobby.members.some((m) => m.user.toString() === myId)) {
      return next(createError("Tu ne fais pas partie de cette séance Multi.", 403));
    }
    if (lobby.status !== 'waiting') {
      return next(createError("Cette séance Multi a déjà commencé.", 422));
    }
    if (lobby.memberCount >= MAX_MEMBERS) {
      return next(createError("Cette séance Multi est complète (5 participants maximum).", 422));
    }

    const isFriend = await Friendship.exists({
      $or: [
        { requester: myId, recipient: friendId, status: 'accepted' },
        { requester: friendId, recipient: myId, status: 'accepted' },
      ],
    });
    if (!isFriend) return next(createError("Tu ne peux inviter que tes amis.", 403));

    const [me, friend] = await Promise.all([
      User.findById(myId).select('pseudo'),
      User.findById(friendId).select('pseudo'),
    ]);
    if (!friend) return next(createError('Ce compte est introuvable.', 404));
    if (lobby.members.some((m) => m.user.toString() === friendId)) {
      return next(createError(`${friend.pseudo} est déjà dans la séance.`, 422));
    }

    // Visible dans l'app même sans notification (web, Expo Go, push coupées).
    // Retrait et ajout dans la même écriture : jamais deux invitations pour un ami.
    const friendObjectId = new mongoose.Types.ObjectId(friendId);
    await WorkoutLobby.updateOne(
      { _id: lobby._id, status: 'waiting' },
      [{ $set: { invitedUsers: { $concatArrays: [
        { $filter: { input: '$invitedUsers', cond: { $ne: ['$$this.user', friendObjectId] } } },
        [{ user: friendObjectId, by: new mongoose.Types.ObjectId(myId), at: new Date() }],
      ] } } }],
      { updatePipeline: true },
    );

    await sendPushToUser(friendId, {
      title: 'Invitation Multi',
      body:  `${me?.pseudo ?? 'Un ami'} t'invite à une séance Multi !`,
      data:  { type: 'lobby_invite', lobbyId: lobby._id.toString(), fromPseudo: me?.pseudo ?? 'Un ami' },
    });

    return res.status(200).json({
      success: true,
      message: `Invitation envoyée à ${friend.pseudo}.`,
    });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// joinLobby  POST /api/lobby/:id/join
// ─────────────────────────────────────────────────────────────────────────────

/** Rejoint un lobby existant (statut initial 'waiting') — idempotent. */
exports.joinLobby = async (req, res, next) => {
  try {
    const myId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return next(createError("Cette séance Multi n'existe plus.", 400));

    const lobby = await enterLobby(id, myId, null);
    await populateLobby(lobby);
    return res.status(200).json({ success: true, lobby: serializeLobby(lobby) });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// readyLobby  POST /api/lobby/:id/ready
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Passe le statut du membre appelant à 'ready' (le rejoint d'abord s'il n'est
 * pas encore membre — évite un aller-retour join+ready côté front). Dès que
 * TOUS les membres sont 'ready', le lobby passe 'active'.
 */
exports.readyLobby = async (req, res, next) => {
  try {
    const myId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return next(createError("Cette séance Multi n'existe plus.", 400));

    const entered = await enterLobby(id, myId, 'ready');

    // Coéquipiers de test God Mode : ils se déclarent prêts en même temps que
    // vous, pour pouvoir tester le passage à 'active' en solo.
    await progressBots(entered, 'ready');
    // Un lobby "Multi" à 1 seul membre n'a pas de sens : il attend un deuxième joueur.
    await startIfReady(id);

    const lobby = await WorkoutLobby.findById(id);
    if (!lobby) return next(joinError(null));
    await populateLobby(lobby);
    return res.status(200).json({ success: true, lobby: serializeLobby(lobby) });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// unreadyLobby  POST /api/lobby/:id/unready
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Repasse le statut du membre appelant à 'waiting' — pendant du bouton
 * "Je ne suis plus prêt" côté front. Seulement possible tant que le lobby
 * est encore 'waiting' (une fois 'active', tout le monde a déjà commencé,
 * il n'y a plus rien à annuler).
 */
exports.unreadyLobby = async (req, res, next) => {
  try {
    const myId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return next(createError("Cette séance Multi n'existe plus.", 400));

    const lobby = await setMemberStatus(id, myId, 'waiting', 'waiting');
    if (!lobby) {
      const current = await WorkoutLobby.findById(id);
      if (!current || current.status !== 'waiting') return next(joinError(current));
      return next(createError("Tu ne fais pas partie de cette séance Multi.", 403));
    }
    await populateLobby(lobby);
    return res.status(200).json({ success: true, lobby: serializeLobby(lobby) });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// finishLobby  POST /api/lobby/:id/finish
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Passe le statut du membre appelant à 'finished'. Dès que TOUS les membres
 * ont fini, le lobby passe 'completed', le bonus XP Multi est figé
 * (`xpBonusPercent`), le compteur totalMultiSessions de chaque membre est
 * incrémenté, et les trophées sociaux Multi sont vérifiés (FIRST_MULTI_SESSION,
 * MULTI_SQUAD_FULL à 5 joueurs, MULTI_SESSIONS_5, MULTI_SESSIONS_30).
 */
exports.finishLobby = async (req, res, next) => {
  try {
    const myId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return next(createError("Cette séance Multi n'existe plus.", 400));

    let lobby = await WorkoutLobby.findById(id);
    if (!lobby) return next(createError("Cette séance Multi n'existe plus.", 404));

    if (lobby.status !== 'active') {
      return next(createError("Cette séance Multi n'est pas en cours.", 422));
    }

    const member = lobby.members.find((m) => m.user.toString() === myId);
    if (!member) {
      return next(createError("Tu ne fais pas partie de cette séance Multi.", 403));
    }

    await setMemberStatus(id, myId, 'active', 'finished');

    // Coéquipiers de test God Mode : ils terminent en même temps que vous.
    await progressBots(lobby, 'finished');

    // Clôture si tout le monde a fini (persistée AVANT la vérification des
    // trophées : checkAndUnlockAchievements interroge WorkoutLobby en base).
    const { closed, unlocked: newlyUnlockedByUser, titles: newlyUnlockedTitlesByUser } =
      await closeLobbyIfDone(lobby._id);
    const allFinished = Boolean(closed);
    lobby = closed || (await WorkoutLobby.findById(lobby._id));

    await populateLobby(lobby);

    return res.status(200).json({
      success: true,
      lobby: serializeLobby(lobby),
      completed: allFinished,
      newlyUnlocked: allFinished ? (newlyUnlockedByUser[myId] ?? []) : [],
      newlyUnlockedTitles: allFinished ? (newlyUnlockedTitlesByUser[myId] ?? []) : [],
    });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// leaveLobby  POST /api/lobby/:id/leave
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Quitte la séance Multi (fermeture du salon d'attente, abandon de la séance).
 * Sans ça, un membre parti restait « pas prêt » (personne ne pouvait plus
 * démarrer) ou « en séance » (les autres attendaient sa fin indéfiniment).
 *
 *  - salon d'attente : le membre est retiré ; si tous les restants sont
 *    prêts (2+), la séance démarre ; un salon vide est supprimé.
 *  - séance en cours : le membre est retiré ; si tous les restants ont
 *    déjà fini, la séance est clôturée pour eux.
 *  - l'hôte qui part transmet son rôle au membre suivant.
 *
 * Idempotent : quitter un salon inexistant, terminé ou déjà quitté répond 200.
 */
exports.leaveLobby = async (req, res, next) => {
  try {
    const myId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return next(createError("Cette séance Multi n'existe plus.", 400));

    // Retrait, nombre de membres et rôle d'hôte dans la même écriture.
    const me = new mongoose.Types.ObjectId(myId);
    const lobby = await WorkoutLobby.findOneAndUpdate(
      { _id: id, 'members.user': me, status: { $ne: 'completed' } },
      [
        { $set: { members: { $filter: { input: '$members', cond: { $ne: ['$$this.user', me] } } } } },
        { $set: {
          memberCount: { $size: '$members' },
          creatorId: { $cond: [{ $eq: ['$creatorId', me] }, { $ifNull: [{ $first: '$members.user' }, me] }, '$creatorId'] },
        } },
      ],
      { returnDocument: 'after', updatePipeline: true },
    );
    if (!lobby) return res.status(200).json({ success: true, lobby: null });

    if (lobby.members.length === 0) {
      // addMember refuse un salon vide : personne ne peut entrer avant la suppression.
      await WorkoutLobby.deleteOne({ _id: lobby._id, 'members.0': { $exists: false } });
    } else if (lobby.status === 'waiting') {
      await startIfReady(lobby._id);
    } else {
      await closeLobbyIfDone(lobby._id);
    }

    return res.status(200).json({ success: true, lobby: null });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// getMyInvites  GET /api/lobby/invites
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Invitations Multi en attente pour l'utilisateur : salons encore ouverts,
 * non complets, où il a été invité il y a moins de 2 h et qu'il n'a pas
 * encore rejoints. Interrogée par l'app (écran Social, popup globale).
 */
exports.getMyInvites = async (req, res, next) => {
  try {
    const myId = req.user.id;
    const since = new Date(Date.now() - INVITE_TTL_MS);

    const hidden = await noContactIds(myId);
    const lobbies = await WorkoutLobby.find({
      status: 'waiting',
      'members.user': { $ne: myId },
      invitedUsers: { $elemMatch: { user: myId, at: { $gte: since }, by: { $nin: [...hidden] } } },
      memberCount: { $lt: MAX_MEMBERS },
    })
      .sort({ updatedAt: -1 })
      .limit(5)
      .populate('members.user', MEMBER_PUBLIC_FIELDS)
      .populate('invitedUsers.by', 'pseudo');

    const invites = lobbies.map((l) => {
      const inv = l.invitedUsers.find((i) => (i.user._id || i.user).toString() === myId);
      return {
        lobbyId:     l._id,
        from:        inv && inv.by ? { _id: inv.by._id, pseudo: inv.by.pseudo } : null,
        invitedAt:   inv ? inv.at : null,
        memberCount: l.memberCount,
        members:     l.members.map((m) => ({ user: m.user, status: m.status })),
      };
    });

    return res.status(200).json({ success: true, invites });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// declineInvite  POST /api/lobby/:id/decline
// ─────────────────────────────────────────────────────────────────────────────

/** Ignore une invitation Multi : elle n'est plus proposée. Idempotent. */
exports.declineInvite = async (req, res, next) => {
  try {
    const myId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return next(createError("Cette séance Multi n'existe plus.", 400));
    await WorkoutLobby.updateOne({ _id: id }, { $pull: { invitedUsers: { user: myId } } });
    return res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
};
