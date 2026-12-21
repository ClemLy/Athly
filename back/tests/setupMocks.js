'use strict';

// Mock global du service d'email pour TOUTE la suite de tests.
//
// email.service.js ouvre une vraie connexion SMTP (Brevo) dès son chargement
// (transporter.verify()) et envoie de vrais emails à chaque inscription/mot de
// passe oublié. Comme quasiment tous les tests créent des utilisateurs via
// register() (helper createAndLoginUser), lancer la suite complète sans ce
// mock épuise le quota gratuit d'envoi en quelques minutes.
//
// Chargé via jest.config.js → setupFilesAfterEnv : exécuté avant chaque
// fichier de test, dans le même registre de modules — email.service.js
// n'est donc jamais réellement chargé ni sa connexion SMTP jamais ouverte.
jest.mock('../services/email.service', () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue({ mocked: true }),
  sendResetPasswordEmail: jest.fn().mockResolvedValue({ mocked: true }),
  isConfigured: jest.fn().mockReturnValue(true),
}));

// La connexion à la base charge `os` avec un import() dynamique, que Jest ne gère
// pas sans --experimental-vm-modules. On fournit donc le module directement.
const mongoose = require('mongoose');
const connect = mongoose.connect.bind(mongoose);
mongoose.connect = (uri, options) => connect(uri, { runtimeAdapters: { os: require('os') }, ...options });

// supertest écoute sur "::" puis appelle 127.0.0.1. Si un autre programme tient déjà ce port sur
// 127.0.0.1 (éditeur, client Git), macOS accepte les deux écoutes et la requête part chez lui (#88).
// Toutes les requêtes passent donc par un seul serveur, ouvert sur 127.0.0.1.
const http = require('http');
const { Test } = require('supertest');

let relais;
let application;

beforeAll((done) => {
  relais = http.createServer((req, res) => application(req, res));
  relais.listen(0, '127.0.0.1', done);
});

afterAll((done) => {
  relais.closeAllConnections();
  relais.close(done);
});

Test.prototype.serverAddress = function serverAddress(serveur, path) {
  [application] = serveur.listeners('request');
  return `http://127.0.0.1:${relais.address().port}${path}`;
};
