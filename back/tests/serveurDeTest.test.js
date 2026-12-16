'use strict';

const net     = require('net');
const request = require('supertest');

// Le port appelé doit être tenu sur 127.0.0.1 même, sinon un autre programme peut le partager (#88).
it('réserve sur 127.0.0.1 le port appelé par supertest', async () => {
  const requete = request((req, res) => res.end('ok')).get('/');
  const port = Number(new URL(requete.url).port);

  const code = await new Promise((resolve) => {
    const intrus = net.createServer();
    intrus.once('error', (erreur) => resolve(erreur.code));
    intrus.listen(port, '127.0.0.1', () => intrus.close(() => resolve('port libre')));
  });

  expect(code).toBe('EADDRINUSE');
  expect((await requete).text).toBe('ok');
});
