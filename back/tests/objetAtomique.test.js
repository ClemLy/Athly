'use strict';

const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const User = require('../models/User');
const config = require('../config/env');
const { xpForLevel, levelFromXP, getRankForLevel } = require('../utils/levelHelpers');

// #230 : l'objet retiré et son effet changent dans la même écriture.
describe("Utilisation d'un objet pendant une panne de la base", () => {
  let user;
  let token;
  const post = (url, itemType) => request(app).post(`/api/inventory/${url}`).set('Authorization', `Bearer ${token}`).send({ itemType });
  const quantite = (doc, type) => doc.inventory.find((i) => i.itemType === type)?.quantity ?? 0;
  const lire = () => User.findById(user._id).lean();

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
  });
  afterAll(async () => {
    await User.deleteMany({});
    await mongoose.connection.close();
  });
  beforeEach(async () => {
    await User.deleteMany({});
    user = await User.create({
      pseudo: 'Objet', discriminator: '0001', email: 'objet@athly.fr', password: 'x', isVerified: true,
      xp: xpForLevel(11) - 100, level: 10, rank: 'Novice', streakGels: 1,
      inventory: [
        { itemType: 'ENERGY_DRINK', rarity: 'common', quantity: 2 },
        { itemType: 'STREAK_FREEZE', rarity: 'rare', quantity: 1 },
        { itemType: 'LEVEL_COUPON', rarity: 'legendary', quantity: 1 },
        { itemType: 'FRAME_COLOR_BLOOD_SANG', rarity: 'unique', quantity: 1 },
      ],
    });
    token = jwt.sign({ id: user._id }, config.jwtSecret);
  });
  afterEach(() => jest.restoreAllMocks());

  // `effet` : l'effet est visible en entier sur le compte.
  const CAS = [
    ['ENERGY_DRINK', 'item/use', (d) => d.xp === xpForLevel(11) + 50 && d.level === 11 && d.rank === 'Initié'],
    ['STREAK_FREEZE', 'item/use', (d) => d.streakGels === 2],
    ['LEVEL_COUPON', 'item/use', (d) => d.level === 11 && d.rank === 'Initié'],
    ['FRAME_COLOR_BLOOD_SANG', 'claim', (d) => d.unlockedCosmetics.includes('FRAME_COLOR_BLOODSANG') && d.equippedFrame.colorId === 'bloodsang'],
  ];

  // La n-ième écriture sur le compte échoue, comme si la base tombait à cet instant.
  it.each(CAS.flatMap((cas) => [1, 2, 3].map((n) => [cas[0], n, cas])))(
    '%s, écriture %i en échec : objet et effet vont ensemble', async (type, failing, [, url, effet]) => {
      const avant = await lire();
      const real = User.findOneAndUpdate;
      let calls = 0;
      jest.spyOn(User, 'findOneAndUpdate').mockImplementation(function patched(...args) {
        calls += 1;
        const query = real.apply(this, args);
        if (calls === failing) query.exec = () => Promise.reject(new Error('base injoignable'));
        return query;
      });
      await post(url, type);
      jest.restoreAllMocks();

      const apres = await lire();
      const retire = quantite(avant, type) - quantite(apres, type);
      expect(retire).toBe(failing === 1 ? 0 : 1);
      expect(effet(apres)).toBe(retire === 1);
    },
  );

  it('cinq utilisations simultanées avec deux objets donnent deux effets', async () => {
    const codes = (await Promise.all(Array.from({ length: 5 }, () => post('item/use', 'ENERGY_DRINK')))).map((r) => r.statusCode).sort();
    expect(codes).toEqual([200, 200, 400, 400, 400]);
    const apres = await lire();
    expect(apres.xp).toBe(xpForLevel(11) + 200);
    expect(quantite(apres, 'ENERGY_DRINK')).toBe(0);
    expect(quantite(apres, 'LEVEL_COUPON')).toBe(1);
  });

  it('le niveau et le rang calculés par la base sont ceux du code', async () => {
    const paliers = [1, 2, 10, 11, 31, 51, 71, 91, 111, 141, 171, 199, 200].flatMap((n) => [xpForLevel(n) - 1, xpForLevel(n), xpForLevel(n) + 1]);
    for (const total of [150, ...paliers.filter((xp) => xp > 150)]) {
      await User.updateOne({ _id: user._id }, { xp: total - 150, inventory: [{ itemType: 'ENERGY_DRINK', rarity: 'common', quantity: 1 }] });
      const { body } = await post('item/use', 'ENERGY_DRINK');
      expect(body.user).toMatchObject({ xp: total, level: levelFromXP(total), rank: getRankForLevel(levelFromXP(total)) });
    }
  });
});
