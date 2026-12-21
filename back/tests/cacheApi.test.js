'use strict';

const request = require('supertest');
const app     = require('../app');

describe('Cache-Control sous /api', () => {
  it('une route protégée sans jeton répond 401 avec no-store', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.statusCode).toBe(401);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('une route inconnue répond 404 avec no-store', async () => {
    const res = await request(app).get('/api/route-inconnue');
    expect(res.statusCode).toBe(404);
    expect(res.headers['cache-control']).toBe('no-store');
  });
});
