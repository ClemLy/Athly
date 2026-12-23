'use strict';

const User              = require('../models/User');
const { drawChestItem } = require('../services/chest.service');
const { consumeWithEffect, exchangeChest, addUniqueItemOnce, purgeEmptyEntries } = require('../services/inventory.service');
const { levelFromXPExpr, rankForLevelExpr } = require('../utils/levelHelpers');
const { checkAndUnlockAchievements }   = require('./reward.controller');
const { checkAndUnlockTitles }         = require('./title.controller');
const { recordActivityEvent }          = require('../services/activity.service');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function createError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

const MIN_LEVEL_FOR_CHEST = 11;

// Coffres cumulés à vie nécessaires pour débloquer le thème cosmétique
// Unique "Rouge Sang Unique" (Réglages → Apparence).
const CHESTS_FOR_BLOOD_SANG_THEME = 100;

// ─── Cosmétiques Uniques réclamables (voir claimUniqueItem) ──────────────────
// itemType (inventaire) → { cosmetic (flag persisté), equip (auto-équipement) }
// equip est optionnel : uniquement pour les cosmétiques de cadre (forme/couleur).
const CLAIMABLE_COSMETICS = {
  PROFILE_FRAME_BLOOD_BOND: {
    cosmetic: 'FRAME_SHAPE_DRAGONFANG',
    equip:    { field: 'equippedFrame.shapeId', value: 'dragonfang' },
  },
  FRAME_COLOR_BLOOD_SANG: {
    cosmetic: 'FRAME_COLOR_BLOODSANG',
    equip:    { field: 'equippedFrame.colorId', value: 'bloodsang' },
  },
  THEME_UNLOCK_BLOOD_SANG: {
    cosmetic: 'THEME_BLOODSANG',
    equip:    null, // le thème de profil est une préférence locale (voir profileThemes.js front)
  },
};

// Effets des consommables : étapes ajoutées à l'écriture qui retire l'objet
// (consumeWithEffect). Le rang se calcule sur le niveau de l'étape précédente.
const orZero = (field) => ({ $ifNull: [field, 0] });
const updateRank = { $set: { rank: rankForLevelExpr('$level') } };
const gainXp = (amount) => [
  { $set: { xp: { $add: [orZero('$xp'), amount] } } },
  { $set: { level: levelFromXPExpr('$xp') } },
  updateRank,
];

const ITEM_EFFECTS = {
  ENERGY_DRINK:        gainXp(150),
  DOUBLE_XP:           gainXp(200),
  TRIPLE_XP:           gainXp(300),
  QUINTUPLE_XP:        gainXp(500),
  STREAK_FREEZE:       [{ $set: { streakGels: { $min: [{ $add: [orZero('$streakGels'), 1] }, 3] } } }],
  SUPER_STREAK_FREEZE: [{ $set: { streakGels: 3 } }],
  LEVEL_COUPON:        [{ $set: { level: { $add: [orZero('$level'), 1] } } }, updateRank],
};

const VALID_USE_ITEMS = Object.keys(ITEM_EFFECTS);

// ─────────────────────────────────────────────────────────────────────────────
// openChest  POST /api/inventory/chest/open
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Ouvre un coffre.
 *
 * Sécurités :
 *  - Niveau minimum 11 (Rang Initié) requis.
 *  - L'utilisateur doit posséder au moins une CHEST_KEY dans son inventaire.
 *
 * Flux :
 *  1. Tire un item aléatoire via l'algorithme de tirage pondéré.
 *  2. En une seule écriture : retire 1 CHEST_KEY, ajoute l'item et incrémente
 *     totalChestsOpened. Sans coffre, le tirage est abandonné.
 *  3. Débloque les trophées éligibles et le thème cosmétique Unique (100 coffres).
 */
exports.openChest = async (req, res, next) => {
  try {
    const drawnItem = drawChestItem();
    const opened = await exchangeChest(req.user.id, drawnItem, MIN_LEVEL_FOR_CHEST);

    if (!opened) {
      // Diagnostic du refus pour renvoyer l'erreur historique appropriée.
      const user = await User.findById(req.user.id).select('level inventory');
      if (!user) return next(createError('Ce compte est introuvable.', 404));
      if (user.level < MIN_LEVEL_FOR_CHEST) {
        return next(createError("Les coffres se débloquent au niveau 11. Continue à t'entraîner.", 403));
      }
      return next(createError("Tu n'as pas de coffre à ouvrir pour le moment.", 400));
    }

    // Flux d'activité (Section IV) : un coffre Légendaire mérite d'être
    // annoncé au groupe — silencieux si l'utilisateur n'a pas de groupe.
    if (drawnItem.rarity === 'legendary') {
      const pseudo = opened.pseudo ?? 'Un membre';
      await recordActivityEvent(
        req.user.id,
        'chest_legendary',
        `${pseudo} a ouvert un coffre Légendaire !`,
        { itemType: drawnItem.itemType },
      );
    }

    // Palier 100 coffres : octroie l'item Unique à réclamer (idempotent —
    // addUniqueItemOnce ne ré-ajoute jamais si déjà possédé/réclamé).
    let themeUnlockGranted = false;
    if (opened.totalChestsOpened >= CHESTS_FOR_BLOOD_SANG_THEME) {
      const granted = await addUniqueItemOnce(req.user.id, 'THEME_UNLOCK_BLOOD_SANG', 'unique');
      themeUnlockGranted = Boolean(granted);
    }

    const finalUser    = await purgeEmptyEntries(req.user.id);
    const newlyUnlocked = await checkAndUnlockAchievements(req.user.id);
    const newlyUnlockedTitles = await checkAndUnlockTitles(req.user.id).catch(() => []);

    return res.status(200).json({
      success:   true,
      message:   'Coffre ouvert !',
      drawnItem,
      inventory: finalUser.inventory,
      totalChestsOpened: opened.totalChestsOpened,
      themeUnlockGranted,
      newlyUnlocked,
      newlyUnlockedTitles,
    });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// claimUniqueItem  POST /api/inventory/claim
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Réclame un cosmétique Unique en attente dans l'inventaire (cadre "Lien de
 * Sang", couleur "Rouge Sang Unique", thème "Rouge Sang Unique"…).
 *
 * Body : { itemType: string } — doit être une clé de CLAIMABLE_COSMETICS.
 *
 * En une seule écriture : retire l'objet, débloque le cosmétique et, pour les
 * cadres, l'équipe.
 *
 * Idempotent au sens sécurité : sans l'item en inventaire, rien ne se passe.
 */
exports.claimUniqueItem = async (req, res, next) => {
  try {
    const { itemType } = req.body;
    const spec = typeof itemType === 'string' && Object.prototype.hasOwnProperty.call(CLAIMABLE_COSMETICS, itemType)
      ? CLAIMABLE_COSMETICS[itemType]
      : null;

    if (!spec) {
      return next(createError(
        "Cet objet ne peut pas être réclamé.",
        400,
      ));
    }

    const updated = await consumeWithEffect(req.user.id, itemType, [{
      $set: {
        unlockedCosmetics: { $setUnion: [{ $ifNull: ['$unlockedCosmetics', []] }, [spec.cosmetic]] },
        ...(spec.equip && { [spec.equip.field]: spec.equip.value }),
      },
    }]);
    if (!updated) {
      const exists = await User.exists({ _id: req.user.id });
      if (!exists) return next(createError('Ce compte est introuvable.', 404));
      return next(createError("Tu ne possèdes pas cet objet.", 400));
    }

    const newlyUnlockedTitles = await checkAndUnlockTitles(req.user.id).catch(() => []);

    return res.status(200).json({
      success:           true,
      message:           'Cosmétique Unique débloqué !',
      unlockedCosmetic:  spec.cosmetic,
      equippedFrame:     updated.equippedFrame,
      unlockedCosmetics: updated.unlockedCosmetics,
      inventory:         updated.inventory,
      newlyUnlockedTitles,
    });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// useItem  POST /api/inventory/item/use
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Utilise un consommable de l'inventaire.
 *
 * Body : { itemType: string }
 *
 * Flux :
 *  1. Valide l'itemType.
 *  2. En une seule écriture : retire 1 unité si l'objet est possédé et applique
 *     l'effet (XP, streakGels, level, rang).
 */
exports.useItem = async (req, res, next) => {
  try {
    const { itemType } = req.body;

    if (typeof itemType !== 'string' || !VALID_USE_ITEMS.includes(itemType)) {
      return next(createError(
        "Cet objet ne peut pas être utilisé.",
        400,
      ));
    }

    const user = await consumeWithEffect(req.user.id, itemType, ITEM_EFFECTS[itemType]);
    if (!user) {
      const exists = await User.exists({ _id: req.user.id });
      if (!exists) return next(createError('Ce compte est introuvable.', 404));
      return next(createError("Tu ne possèdes pas cet objet.", 400));
    }

    return res.status(200).json({
      success: true,
      message: "Objet utilisé avec succès.",
      user: {
        xp:         user.xp,
        level:      user.level,
        rank:       user.rank,
        streakGels: user.streakGels,
        inventory:  user.inventory,
      },
    });
  } catch (err) {
    next(err);
  }
};
