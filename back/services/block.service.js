'use strict';

const { Types } = require('mongoose');
const UserBlock    = require('../models/UserBlock');
const Friendship   = require('../models/Friendship');
const StreakGroup  = require('../models/StreakGroup');
const WorkoutLobby = require('../models/WorkoutLobby');

const toId = (id) => new Types.ObjectId(String(id));

/** Vrai si l'un des deux a bloqué l'autre. */
async function isBlockedBetween(a, b) {
  return Boolean(await UserBlock.exists({
    $or: [{ blocker: a, blocked: b }, { blocker: b, blocked: a }],
  }));
}

/** Comptes sans contact possible avec `userId`, dans un sens ou dans l'autre. */
async function noContactIds(userId) {
  const blocks = await UserBlock.find({ $or: [{ blocker: userId }, { blocked: userId }] })
    .select('blocker blocked').lean();
  return new Set(blocks.map((b) => String(String(b.blocker) === String(userId) ? b.blocked : b.blocker)));
}

/**
 * Vrai si les deux comptes se connaissent dans l'application : relation, groupe,
 * séance Multi, ou blocage déjà posé par `me`. Sans lien, un identifiant deviné
 * ne donne rien.
 */
async function haveLink(me, other) {
  const both = (...fields) => ({
    $and: [me, other].map((id) => ({ $or: fields.map((f) => ({ [f]: id })) })),
  });
  const links = await Promise.all([
    Friendship.exists({ $or: [{ requester: me, recipient: other }, { requester: other, recipient: me }] }),
    StreakGroup.exists(both('members', 'pendingInvites')),
    WorkoutLobby.exists(both('members.user', 'invitedUsers.user', 'invitedUsers.by')),
    UserBlock.exists({ blocker: me, blocked: other }),
  ]);
  return links.some(Boolean);
}

/**
 * Bloque `other` et retire ce qui les relie : amitié ou demande, invitations de
 * groupe et de séance Multi. Un groupe commun reste en place. Le blocage est
 * écrit en premier : ce qui arrive ensuite le trouve.
 */
async function blockUser(me, other) {
  const [a, b] = [toId(me), toId(other)];
  await UserBlock.updateOne({ blocker: a, blocked: b }, { $setOnInsert: { blocker: a, blocked: b } }, { upsert: true });
  await Promise.all([
    Friendship.deleteMany({ $or: [{ requester: a, recipient: b }, { requester: b, recipient: a }] }),
    StreakGroup.updateMany({ members: a, pendingInvites: b }, { $pull: { pendingInvites: b } }),
    StreakGroup.updateMany({ members: b, pendingInvites: a }, { $pull: { pendingInvites: a } }),
    WorkoutLobby.updateMany(
      { invitedUsers: { $elemMatch: { $or: [{ user: a, by: b }, { user: b, by: a }] } } },
      { $pull: { invitedUsers: { $or: [{ user: a, by: b }, { user: b, by: a }] } } },
    ),
  ]);
}

/** Lève le blocage posé par `me`. L'amitié n'est pas rétablie. */
async function unblockUser(me, other) {
  await UserBlock.deleteOne({ blocker: me, blocked: other });
}

/** Comptes bloqués par `me`, du plus récent au plus ancien. */
async function listBlocked(me) {
  const blocks = await UserBlock.find({ blocker: me }).sort({ createdAt: -1 })
    .populate('blocked', 'pseudo discriminator').lean();
  return blocks.filter((b) => b.blocked).map((b) => ({
    user: { _id: b.blocked._id, pseudo: b.blocked.pseudo, discriminator: b.blocked.discriminator },
    blockedAt: b.createdAt,
  }));
}

module.exports = { isBlockedBetween, noContactIds, haveLink, blockUser, unblockUser, listBlocked };
