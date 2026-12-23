'use strict';

const User = require('../models/User');

// ─── Opérations d'inventaire atomiques ────────────────────────────────────────
// Toutes les écritures passent par findOneAndUpdate conditionnel : aucune
// fenêtre de race condition (double-spend, double-octroi) possible.

// Expression d'agrégation : `input` avec la quantité de `type` changée de `delta`.
const changeQuantity = (type, delta, input) => ({
  $map: {
    input,
    as: 'item',
    in: {
      $cond: [
        { $eq: ['$$item.itemType', type] },
        { $mergeObjects: ['$$item', { quantity: { $add: ['$$item.quantity', delta] } }] },
        '$$item',
      ],
    },
  },
});

// Inventaire sans une unité de `type`, entrées épuisées retirées.
const withoutOne = (type) => ({
  $filter: { input: changeQuantity(type, -1, '$inventory'), as: 'item', cond: { $gt: ['$$item.quantity', 0] } },
});

const owns = (type) => ({ inventory: { $elemMatch: { itemType: type, quantity: { $gte: 1 } } } });

/**
 * Retire une unité de l'objet et applique son effet en une seule écriture : une
 * panne ne peut pas retirer l'objet sans donner l'effet (#230).
 * @param effect étapes `$set` d'un pipeline de mise à jour
 * @returns Le document User APRÈS l'effet, null si l'objet n'est pas possédé.
 */
async function consumeWithEffect(userId, itemType, effect) {
  return User.findOneAndUpdate(
    { _id: userId, ...owns(itemType) },
    [{ $set: { inventory: withoutOne(itemType) } }, ...effect],
    { returnDocument: 'after', updatePipeline: true },
  );
}

/**
 * Ajoute atomiquement `quantity` unités d'un item ($inc si l'entrée existe,
 * sinon $push gardé par $ne pour éviter un double-push concurrent).
 * @returns Le document User APRÈS ajout.
 */
async function addItemAtomic(userId, itemType, rarity, quantity = 1) {
  const incremented = await User.findOneAndUpdate(
    { _id: userId, 'inventory.itemType': itemType },
    { $inc: { 'inventory.$.quantity': quantity } },
    { returnDocument: 'after' },
  );
  if (incremented) return incremented;

  const pushed = await User.findOneAndUpdate(
    { _id: userId, 'inventory.itemType': { $ne: itemType } },
    { $push: { inventory: { itemType, rarity, quantity } } },
    { returnDocument: 'after' },
  );
  if (pushed) return pushed;

  // Course perdue contre un $push concurrent du même itemType : on retombe
  // sur le $inc, qui matche forcément maintenant.
  return User.findOneAndUpdate(
    { _id: userId, 'inventory.itemType': itemType },
    { $inc: { 'inventory.$.quantity': quantity } },
    { returnDocument: 'after' },
  );
}

/**
 * Ajoute un item UNIQUEMENT s'il n'est pas déjà possédé (jamais de doublon).
 * Utilisé pour les récompenses uniques (cosmétiques niveau 5 d'amitié).
 * @returns Le document User si l'item vient d'être ajouté, null s'il existait déjà.
 */
async function addUniqueItemOnce(userId, itemType, rarity) {
  return User.findOneAndUpdate(
    { _id: userId, 'inventory.itemType': { $ne: itemType } },
    { $push: { inventory: { itemType, rarity, quantity: 1 } } },
    { returnDocument: 'after' },
  );
}

/**
 * Échange un coffre contre l'objet tiré et compte l'ouverture, en une seule
 * écriture : une panne ne peut pas retirer le coffre sans donner l'objet (#227).
 * @returns Le document User APRÈS échange, null sans coffre ou sous le niveau requis.
 */
async function exchangeChest(userId, { itemType, rarity }, minLevel) {
  return User.findOneAndUpdate(
    {
      _id: userId,
      level: { $gte: minLevel },
      ...owns('CHEST_KEY'),
    },
    [{
      $set: {
        totalChestsOpened: { $add: [{ $ifNull: ['$totalChestsOpened', 0] }, 1] },
        inventory: {
          $let: {
            vars: { rest: withoutOne('CHEST_KEY') },
            in: {
              $cond: [
                { $in: [itemType, '$$rest.itemType'] },
                changeQuantity(itemType, 1, '$$rest'),
                { $concatArrays: ['$$rest', [{ itemType, rarity, quantity: 1 }]] },
              ],
            },
          },
        },
      },
    }],
    { returnDocument: 'after', updatePipeline: true },
  );
}

/**
 * Purge les entrées d'inventaire tombées à 0 (une entrée épuisée disparaît).
 * @returns Le document User APRÈS purge.
 */
async function purgeEmptyEntries(userId) {
  return User.findOneAndUpdate(
    { _id: userId },
    { $pull: { inventory: { quantity: { $lte: 0 } } } },
    { returnDocument: 'after' },
  );
}

module.exports = { consumeWithEffect, exchangeChest, addItemAtomic, addUniqueItemOnce, purgeEmptyEntries };
