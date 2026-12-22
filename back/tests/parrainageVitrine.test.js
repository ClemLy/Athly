'use strict';

const crypto   = require('crypto');
const request  = require('supertest');
const mongoose = require('mongoose');
const jwt      = require('jsonwebtoken');
const app      = require('../app');
const config   = require('../config/env');
const User     = require('../models/User');
const { rewardReferrerIfEligible, MAX_REWARDED_REFERRALS } = require('../services/referral.service');

// #61 : le coupon de niveau du parrain dépend du compte du filleul et le
// nombre de filleuls récompensés par parrain est limité ; la vitrine de
// trophées n'accepte que des trophées du compte.

const hash = (userId, code) =>
  crypto.createHmac('sha256', config.jwtSecret).update(`${userId}:${code}`).digest('hex');

const signToken = (userId) => jwt.sign({ id: userId }, config.jwtSecret, { expiresIn: '5m' });

const coupons = async (userId) => {
  const u = await User.findById(userId).select('inventory').lean();
  return u.inventory.find((i) => i.itemType === 'LEVEL_COUPON')?.quantity ?? 0;
};

const makeUser = async (name, extra = {}) => {
  const user = await User.create({
    pseudo: name,
    name,
    email: `${name.toLowerCase()}@athly.fr`,
    password: 'x',
    isVerified: true,
    referralCode: `ATH-${name.toUpperCase()}`,
    ...extra,
  });
  return { id: user._id.toString(), token: signToken(user._id.toString()), code: user.referralCode };
};

describe('Parrainage et vitrine (#61)', () => {
  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
  });
  afterAll(async () => {
    await User.deleteMany({});
    await mongoose.connection.close();
  });
  beforeEach(async () => {
    await User.deleteMany({});
  });

  describe('coupon du parrain', () => {
    it('inscription avec code : pas de coupon avant la vérification du compte', async () => {
      const alice = await makeUser('Alice');
      const res = await request(app).post('/api/auth/register')
        .send({ pseudo: 'Bob', email: 'bob@athly.fr', password: 'Password123!', referralCode: alice.code });
      expect(res.statusCode).toBe(201);
      expect(await coupons(alice.id)).toBe(0);
    });

    it('vérification de l\'e-mail : coupon donné une seule fois', async () => {
      const alice = await makeUser('Alice');
      await request(app).post('/api/auth/register')
        .send({ pseudo: 'Bob', email: 'bob@athly.fr', password: 'Password123!', referralCode: alice.code });
      const bob = await User.findOne({ email: 'bob@athly.fr' });
      await User.updateOne({ _id: bob._id }, { verificationCode: hash(bob._id, '123456'), codeExpires: new Date(Date.now() + 60000) });

      const ok = await request(app).post('/api/auth/verify-email').send({ email: 'bob@athly.fr', code: '123456' });
      expect(ok.statusCode).toBe(200);
      expect(await coupons(alice.id)).toBe(1);

      const again = await request(app).post('/api/auth/verify-email').send({ email: 'bob@athly.fr', code: '123456' });
      expect(again.statusCode).toBe(400);
      await rewardReferrerIfEligible(bob._id.toString());
      expect(await coupons(alice.id)).toBe(1);
    });

    it('réinitialisation du mot de passe d\'un compte non vérifié : coupon donné à ce moment', async () => {
      const alice = await makeUser('Alice');
      await request(app).post('/api/auth/register')
        .send({ pseudo: 'Bob', email: 'bob@athly.fr', password: 'Password123!', referralCode: alice.code });
      const bob = await User.findOne({ email: 'bob@athly.fr' });
      await User.updateOne({ _id: bob._id }, { resetPasswordCode: hash(bob._id, '654321'), codeExpires: new Date(Date.now() + 60000) });

      const res = await request(app).post('/api/auth/reset-password')
        .send({ email: 'bob@athly.fr', code: '654321', newPassword: 'NouveauPass123!' });
      expect(res.statusCode).toBe(200);
      expect(await coupons(alice.id)).toBe(1);
    });

    it('réinitialisation du mot de passe d\'un filleul déjà vérifié : pas de second coupon', async () => {
      const alice = await makeUser('Alice');
      const bob = await makeUser('Bob');
      await request(app).post('/api/referral/claim')
        .set('Authorization', `Bearer ${bob.token}`).send({ referralCode: alice.code });
      expect(await coupons(alice.id)).toBe(1);
      await User.updateOne({ _id: bob.id }, { resetPasswordCode: hash(bob.id, '654321'), codeExpires: new Date(Date.now() + 60000) });

      const res = await request(app).post('/api/auth/reset-password')
        .send({ email: 'bob@athly.fr', code: '654321', newPassword: 'NouveauPass123!' });
      expect(res.statusCode).toBe(200);
      expect(await coupons(alice.id)).toBe(1);
    });

    it('code saisi après l\'inscription : coupon donné si le filleul est vérifié', async () => {
      const alice = await makeUser('Alice');
      const bob = await makeUser('Bob');
      const res = await request(app).post('/api/referral/claim')
        .set('Authorization', `Bearer ${bob.token}`).send({ referralCode: alice.code });
      expect(res.statusCode).toBe(200);
      expect(await coupons(alice.id)).toBe(1);
      expect(await coupons(bob.id)).toBe(1);
    });

    it('code saisi par un compte non vérifié : coupon différé', async () => {
      const alice = await makeUser('Alice');
      const bob = await makeUser('Bob', { isVerified: false });
      await request(app).post('/api/referral/claim')
        .set('Authorization', `Bearer ${bob.token}`).send({ referralCode: alice.code });
      expect(await coupons(alice.id)).toBe(0);
      expect(await rewardReferrerIfEligible(bob.id)).toBe(false);
      await User.updateOne({ _id: bob.id }, { isVerified: true });
      expect(await rewardReferrerIfEligible(bob.id)).toBe(true);
      expect(await rewardReferrerIfEligible(bob.id)).toBe(false);
      expect(await coupons(alice.id)).toBe(1);
    });

    it('au plus 10 filleuls récompensés par parrain, les suivants gardent leurs propres récompenses', async () => {
      const alice = await makeUser('Alice');
      const total = MAX_REWARDED_REFERRALS + 2;
      for (let i = 0; i < total; i += 1) {
        const f = await makeUser(`Filleul${i}`);
        const res = await request(app).post('/api/referral/claim')
          .set('Authorization', `Bearer ${f.token}`).send({ referralCode: alice.code });
        expect(res.statusCode).toBe(200);
        expect(await coupons(f.id)).toBe(1);
      }
      expect(MAX_REWARDED_REFERRALS).toBe(10);
      expect(await coupons(alice.id)).toBe(10);
    });

    it('un filleul non récompensé à cause de la limite ne l\'est pas plus tard', async () => {
      const alice = await makeUser('Alice', { referralRewardsGiven: MAX_REWARDED_REFERRALS });
      const bob = await makeUser('Bob', { referredBy: alice.id });
      expect(await rewardReferrerIfEligible(bob.id)).toBe(false);
      expect(await rewardReferrerIfEligible(bob.id)).toBe(false);
      expect(await coupons(alice.id)).toBe(0);
    });

    it('un compte sans parrain ne déclenche rien', async () => {
      const bob = await makeUser('Bob');
      expect(await rewardReferrerIfEligible(bob.id)).toBe(false);
    });
  });

  describe('vitrine de trophées', () => {
    const put = (u, ids) => request(app).put('/api/users/me/showcase')
      .set('Authorization', `Bearer ${u.token}`).send({ achievementIds: ids });
    const own = (u, ids) => User.updateOne({ _id: u.id }, { $push: { achievements: { $each: ids.map((achievementId) => ({ achievementId })) } } });

    it('refuse un trophée absent des trophées du compte', async () => {
      const alice = await makeUser('Alice');
      await own(alice, ['ignition']);
      const res = await put(alice, ['ignition', 'titan']);
      expect(res.statusCode).toBe(200);
      expect(res.body.showcasedAchievements).toEqual(['ignition']);
    });

    it('accepte un trophée du compte', async () => {
      const alice = await makeUser('Alice');
      await own(alice, ['ignition', 'titan']);
      const res = await put(alice, ['titan', 'ignition']);
      expect(res.body.showcasedAchievements).toEqual(['titan', 'ignition']);
    });

    it('ne retire jamais un trophée déjà affiché, même absent des trophées du compte', async () => {
      const alice = await makeUser('Alice', { showcasedAchievements: ['promise'] });
      await own(alice, ['ignition']);
      const res = await put(alice, ['promise', 'ignition', 'titan']);
      expect(res.body.showcasedAchievements).toEqual(['promise', 'ignition']);
    });

    it('un trophée affiché se retire en l\'omettant de la liste', async () => {
      const alice = await makeUser('Alice', { showcasedAchievements: ['promise'] });
      const res = await put(alice, []);
      expect(res.body.showcasedAchievements).toEqual([]);
    });

    it('l\'ordre de synchronisation importe peu : trophée ajouté après coup, affiché au deuxième envoi', async () => {
      const alice = await makeUser('Alice');
      const first = await put(alice, ['ignition']);
      expect(first.body.showcasedAchievements).toEqual([]);
      await own(alice, ['ignition']);
      const second = await put(alice, ['ignition']);
      expect(second.body.showcasedAchievements).toEqual(['ignition']);
    });
  });
});
