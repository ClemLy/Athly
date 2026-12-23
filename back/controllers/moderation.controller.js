'use strict';

const { isValidObjectId } = require('mongoose');
const Report = require('../models/Report');
const { haveLink, blockUser, unblockUser, listBlocked } = require('../services/block.service');

const MAX_REPORTS_PER_DAY = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

function createError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

// Même réponse pour un compte inexistant et pour un compte sans lien avec le mien.
async function checkTarget(myId, userId) {
  if (!isValidObjectId(userId)) throw createError('Ce compte est introuvable.', 404);
  if (String(userId) === myId) throw createError('Cette action ne peut pas viser ton propre compte.', 422);
  if (!await haveLink(myId, userId)) throw createError('Ce compte est introuvable.', 404);
}

// GET /api/moderation/blocks
exports.getBlocks = async (req, res, next) => {
  try {
    const blocks = await listBlocked(req.user.id);
    return res.status(200).json({ success: true, count: blocks.length, blocks });
  } catch (err) {
    next(err);
  }
};

// POST /api/moderation/blocks  { userId }
exports.block = async (req, res, next) => {
  try {
    const { userId } = req.body;
    await checkTarget(req.user.id, userId);
    await blockUser(req.user.id, userId);
    return res.status(200).json({ success: true, message: 'Compte bloqué.' });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/moderation/blocks/:userId
exports.unblock = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.userId)) return next(createError('Ce compte est introuvable.', 404));
    await unblockUser(req.user.id, req.params.userId);
    return res.status(200).json({ success: true, message: 'Compte débloqué.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/moderation/reports  { userId, reason, text? }
exports.report = async (req, res, next) => {
  try {
    const { userId, reason, text } = req.body;
    await checkTarget(req.user.id, userId);

    const since = new Date(Date.now() - DAY_MS);
    if (await Report.countDocuments({ reporter: req.user.id, createdAt: { $gte: since } }) >= MAX_REPORTS_PER_DAY) {
      return next(createError(`Tu as déjà envoyé ${MAX_REPORTS_PER_DAY} signalements en 24 heures. Réessaie demain.`, 429));
    }
    const alreadyOpen = () => createError('Tu as déjà signalé cette personne. Ce signalement est en attente de lecture.', 409);
    if (await Report.exists({ reporter: req.user.id, reported: userId, status: 'open' })) return next(alreadyOpen());
    try {
      await Report.create({ reporter: req.user.id, reported: userId, reason, text });
    } catch (err) {
      // Double appui : l'index unique garde un seul signalement en cours.
      if (err.code === 11000) return next(alreadyOpen());
      throw err;
    }
    return res.status(201).json({ success: true, message: 'Signalement envoyé.' });
  } catch (err) {
    next(err);
  }
};
