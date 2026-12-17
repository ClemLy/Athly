'use strict';

const User = require('../models/User');
const { addItemAtomic } = require('./inventory.service');

const MAX_REWARDED_REFERRALS = 10;

/**
 * Donne le coupon de niveau au parrain d'un filleul, une seule fois, quand le
 * compte du filleul est vérifié. À appeler après chaque vérification de compte
 * et après l'enregistrement d'un parrain.
 *
 * Le marqueur du filleul est posé avant le compteur du parrain : deux appels
 * simultanés ne passent pas le premier filtre, et un filleul au-delà de la
 * limite est marqué traité sans coupon.
 *
 * @returns {Promise<boolean>} true si un coupon a été donné
 */
async function rewardReferrerIfEligible(filleulId) {
  const filleul = await User.findOneAndUpdate(
    { _id: filleulId, isVerified: true, referredBy: { $ne: null }, referrerRewardSettled: { $ne: true } },
    { $set: { referrerRewardSettled: true } },
    { returnDocument: 'before' },
  ).select('referredBy');
  if (!filleul) return false;

  const referrer = await User.findOneAndUpdate(
    { _id: filleul.referredBy, referralRewardsGiven: { $not: { $gte: MAX_REWARDED_REFERRALS } } },
    { $inc: { referralRewardsGiven: 1 } },
    { returnDocument: 'after' },
  ).select('_id');
  if (!referrer) return false;

  await addItemAtomic(referrer._id, 'LEVEL_COUPON', 'legendary', 1);
  return true;
}

module.exports = { rewardReferrerIfEligible, MAX_REWARDED_REFERRALS };
