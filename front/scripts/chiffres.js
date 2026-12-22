'use strict';

// Affiche les chiffres cités dans la documentation, lus dans le code.
// Usage, depuis la racine du dépôt : node front/scripts/chiffres.js

const fs = require('fs');
const path = require('path');
const Module = require('module');
const babel = require('@babel/core');

const RACINE = path.join(__dirname, '..', '..');
const SRC = path.join(RACINE, 'front', 'src');

// Les catalogues du front sont des modules ES : ils passent par Babel.
const chargerJs = Module._extensions['.js'];
Module._extensions['.js'] = (module, fichier) => {
  if (!fichier.startsWith(SRC)) return chargerJs(module, fichier);
  const { code } = babel.transformFileSync(fichier, {
    babelrc: false,
    configFile: false,
    presets: [[require.resolve('@babel/preset-env'), { targets: { node: 'current' } }]],
  });
  return module._compile(code, fichier);
};

const compter = (dossier, filtre) => fs.readdirSync(path.join(RACINE, dossier)).filter((f) => filtre.test(f)).length;
const front = (fichier) => require(path.join(SRC, fichier));
const back = (fichier) => require(path.join(RACINE, 'back', fichier));

// Le catalogue des trophées du serveur est dans un contrôleur qui charge
// Mongoose : ses entrées sont comptées dans le texte.
const trophees = fs.readFileSync(path.join(RACINE, 'back/controllers/reward.controller.js'), 'utf8');

const { BUILTIN_CATALOG } = front('data/exerciseCatalog.js');
const { TROPHY_CATALOG } = front('data/trophyCatalog.js');
const { RITUAL_TYPES } = front('data/ritualTypes.js');
const { TUTORIAL_CHAPTERS } = front('data/tutorialChapters.js');
const { TITLE_CATALOG } = back('data/titleCatalog.js');
const { xpForLevel, MAX_LEVEL } = back('utils/levelHelpers.js');

const chiffres = {
  'Modèles Mongoose': compter('back/models', /\.js$/),
  'Contrôleurs': compter('back/controllers', /\.js$/),
  'Fichiers de routes': compter('back/routes', /\.js$/),
  'Services du back': compter('back/services', /\.js$/),
  'Validateurs Joi': compter('back/validators', /\.js$/),
  'Contextes React': compter('front/src/context', /\.js$/),
  'Exercices du catalogue': BUILTIN_CATALOG.length,
  'Trophées locaux, sans Souverain Absolu': TROPHY_CATALOG.length,
  'Trophées du serveur': (trophees.match(/^\s*category:\s+'/gm) || []).length,
  'Titres': Object.keys(TITLE_CATALOG).length,
  'Rituels': RITUAL_TYPES.length,
  'Chapitres du tutoriel': TUTORIAL_CHAPTERS.length,
  'Niveau maximal': MAX_LEVEL,
};
for (const n of [1, 10, 11, 100, 200]) chiffres[`XP du niveau ${n}`] = xpForLevel(n);

for (const [nom, valeur] of Object.entries(chiffres)) process.stdout.write(`${nom} : ${valeur}\n`);
