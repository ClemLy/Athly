const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');

describe('GET /health', () => {
  it('devrait retourner un statut 200', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('status', 'OK');
  });
});

// La sonde de disponibilité appelle /health/ready : elle doit échouer quand la
// base ne répond pas, ce que /health ne détecte pas.
describe('GET /health/ready', () => {
  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  it('répond 200 quand la base répond', async () => {
    const res = await request(app).get('/health/ready');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ status: 'OK' });
  });

  it("répond 503 quand la connexion à la base n'est pas ouverte", async () => {
    await mongoose.connection.close();
    try {
      const res = await request(app).get('/health/ready');
      expect(res.statusCode).toBe(503);
      expect(res.body).toEqual({ status: 'UNAVAILABLE' });
    } finally {
      await mongoose.connect(process.env.MONGO_URI);
    }
  });

  it('répond 503 quand la base ne répond pas à la requête de test', async () => {
    jest.spyOn(mongoose.connection.db, 'admin').mockReturnValue({
      ping: () => Promise.reject(new Error('timeout')),
    });
    const res = await request(app).get('/health/ready');
    expect(res.statusCode).toBe(503);
  });

  it("n'expose aucune information interne", async () => {
    jest.spyOn(mongoose.connection.db, 'admin').mockReturnValue({
      ping: () => Promise.reject(new Error('detail interne')),
    });
    const res = await request(app).get('/health/ready');
    expect(JSON.stringify(res.body)).not.toMatch(/detail interne/);
  });

  it('ne dépend pas du limiteur de requêtes de /api', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await request(app).get('/health/ready');
      expect(res.statusCode).toBe(200);
    }
  });
});
