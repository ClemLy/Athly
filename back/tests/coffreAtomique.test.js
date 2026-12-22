'use strict';

const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const User = require('../models/User');
const config = require('../config/env');

// #227 : le coffre retiré et l'objet donné changent dans la même écriture.
describe("Ouverture d'un coffre pendant une panne de la base", () => {
  let user;
  let token;
  const open = () => request(app).post('/api/inventory/chest/open').set('Authorization', `Bearer ${token}`);
  const stock = async () => {
    const { inventory, totalChestsOpened } = await User.findById(user._id).lean();
    const chests = inventory.find((i) => i.itemType === 'CHEST_KEY')?.quantity ?? 0;
    const items = inventory.filter((i) => i.itemType !== 'CHEST_KEY').reduce((n, i) => n + i.quantity, 0);
    return { chests, items, opened: totalChestsOpened };
  };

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
      pseudo: 'Coffre', discriminator: '0001', email: 'coffre@athly.fr', password: 'x', isVerified: true,
      level: 11, inventory: [{ itemType: 'CHEST_KEY', rarity: 'common', quantity: 2 }],
    });
    token = jwt.sign({ id: user._id }, config.jwtSecret);
  });
  afterEach(() => jest.restoreAllMocks());

  // La n-ième écriture sur le compte échoue, comme si la base tombait à cet instant.
  it.each([1, 2, 3, 4])("écriture %i en échec : jamais de coffre retiré sans objet", async (failing) => {
    const real = User.findOneAndUpdate;
    let calls = 0;
    jest.spyOn(User, 'findOneAndUpdate').mockImplementation(function patched(...args) {
      calls += 1;
      if (calls === failing) {
        const query = real.apply(this, args);
        query.exec = () => Promise.reject(new Error('base injoignable'));
        return query;
      }
      return real.apply(this, args);
    });
    await open();
    jest.restoreAllMocks();

    const after = await stock();
    expect(after.chests + after.items).toBe(2);
    expect(after.opened).toBe(after.items);
  });

  it('un objet déjà possédé voit sa quantité augmenter, le dernier coffre disparaît', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0); // toujours l'objet commun
    expect((await open()).statusCode).toBe(200);
    const res = await open();
    expect(res.body.inventory).toEqual([expect.objectContaining({ itemType: 'ENERGY_DRINK', rarity: 'common', quantity: 2 })]);
    expect(await stock()).toEqual({ chests: 0, items: 2, opened: 2 });
    expect((await open()).statusCode).toBe(400);
  });

  it('cinq ouvertures simultanées avec deux coffres donnent deux objets', async () => {
    const codes = (await Promise.all(Array.from({ length: 5 }, open))).map((r) => r.statusCode).sort();
    expect(codes).toEqual([200, 200, 400, 400, 400]);
    expect(await stock()).toEqual({ chests: 0, items: 2, opened: 2 });
  });
});
