'use strict';

// Tout le test reste sur la machine : aucune adresse n'est lue dans un .env.
module.exports = {
  API: 'http://127.0.0.1:4120',
  APP: 'http://127.0.0.1:4121',
  MOT_DE_PASSE: 'Fumee-2026',
  // Un compte par test.
  COMPTES: { parcours: 'parcours@example.com', limite: 'limite@example.com', multi: 'multi@example.com', ami: 'ami@example.com', horsLigne: 'horsligne@example.com' },
  // Départ de l'horloge du test : un mercredi à 10 h, loin de minuit. Les quêtes
  // du jour dépendent de la date, elles sont donc toujours les mêmes.
  DEPART: '2027-01-13T09:00:00.000Z',
};
