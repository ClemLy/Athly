// Démonstrations des exercices : dessins du projet Everkinetic (CC BY-SA 4.0).
// Source, licence et modifications : public/exercices/LICENSE.md. Le crédit
// affiché dans l'app est obligatoire (DRAWINGS_CREDIT).
//
// Chaque démo = deux dessins (position 1, position 2) que le lecteur alterne
// (ExerciseDemoModal). Les fichiers sont servis par le site, hors du bundle et
// hors du précache : ils ne sont téléchargés que lorsqu'ils s'affichent.
//
// La correspondance est faite à la main, en regardant chaque dessin : matériel,
// inclinaison, position du corps, prise, et position 1 = départ du mouvement. Un
// exercice sans dessin exact n'est pas mappé : il garde son mannequin quand celui-ci
// montre le bon mouvement (`demo` dans calisthenics.js), sinon le lien vidéo.
// Clé = normalizeId(nom de l'exercice), ce qui couvre aussi bien le
// catalogue (ids `bx-<clé>`) que les séances types (identifiées par leur nom).

import { normalizeId } from '../constants/exerciseFilters';
import { catalogEntryFor } from './exerciseCatalog';

export const DRAWINGS_PATH = '/exercices';

export const DRAWINGS_CREDIT = {
  text: 'Dessins : Everkinetic, CC BY-SA 4.0, modifiés',
  sourceUrl: 'https://github.com/everkinetic/data',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr',
};

// Clé de l'exercice → numéro du mouvement chez Everkinetic.
const DEMOS = {
  // ─── Pectoraux ─────────────────────────────────────────────────────────────
  'developpe-couche': '0082',
  'developpe-couche-barre': '0082',
  'developpe-incline': '0061',
  'developpe-incline-barre': '0043',
  'developpe-incline-machine': '0084',
  'developpe-decline-barre': '0051',
  'developpe-decline-machine': '0085',
  'developpe-serre-barre': '0049',
  'ecarte-incline': '0062',
  'ecarte-decline': '0053',
  'ecarte-a-la-poulie': '0048',
  'ecarte-machine': '0047',
  'cable-crossover-haut': '0048',
  'cable-fly-couche-incline': '0060',
  'pec-deck': '0047',
  'pompes': '0077',
  'pompes-declinees': '0075',
  'pompes-descente-lente': '0077',

  // ─── Dos ───────────────────────────────────────────────────────────────────
  'tractions': '0087',
  'tractions-prise-large': '0091',
  'chin-ups': '0089',
  'rowing-t-bar': '0029',
  'tirage-poitrine': '0097',
  'tirage-poitrine-prise-large': '0097',
  'tirage-poitrine-prise-neutre': '0096',
  'tirage-horizontal': '0025',
  'rowing-serre-cable': '0025',
  'pull-over-a-la-poulie': '0092',
  'cable-lat-pullover': '0092',
  'pull-over-haltere': '0079',
  'hyperextensions': '0103',
  'good-morning': '0101',
  'shrug-barre': '0030',
  'shrug-halteres': '0005',
  'upright-row': '0014',

  // ─── Épaules ───────────────────────────────────────────────────────────────
  'single-arm-overhead-press-haltere': '0038',
  'developpe-epaules-machine': '0003',
  'elevations-frontales': '0033',
  'elevations-frontales-barre': '0007',
  'elevations-frontales-poulie': '0008',
  'elevations-laterales': '0018',
  'rowing-menton': '0014',

  // ─── Bras ──────────────────────────────────────────────────────────────────
  'curl-halteres': '0224',
  'curl-alterne-halteres': '0223',
  'curl-halteres-assis': '0243',
  'curl-marteau': '0227',
  'curl-marteau-croise': '0221',
  'curl-barre': '0211',
  'curl-prise-large-barre': '0250',
  'curl-prise-serree-barre': '0219',
  'curl-barre-ez': '0226',
  'curl-a-la-poulie': '0212',
  'curl-barre-poulie-basse': '0212',
  'curl-a-la-poulie-corde': '0216',
  'hammer-curl-poulie-corde': '0216',
  'hammer-rope-curl': '0216',
  'curl-larry-scott': '0249',
  'curl-pupitre': '0239',
  'hammer-curl-pupitre': '0240',
  'curl-concentration': '0220',
  'curl-incline-halteres': '0228',
  'spider-curl': '0225',
  'drag-curl': '0222',
  'extension-triceps-haltere': '0198',
  'extension-overhead-haltere': '0198',
  'skull-crusher': '0183',
  'tate-press': '0203',
  'triceps-poulie-haute': '0205',
  'triceps-poulie-corde': '0206',
  'triceps-poulie-poignee-v': '0207',
  'triceps-poulie-unilateral': '0166',
  'single-arm-cable-triceps': '0166',
  'kickback-haltere': '0204',
  'dips': '0172',
  'dips-negatifs': '0172',

  // ─── Jambes ────────────────────────────────────────────────────────────────
  'squat': '0122',
  'squat-box': '0133',
  'squat-halteres': '0130',
  'front-squat': '0138',
  'squat-overhead-barre': '0151',
  'squat-sumo-barre': '0160',
  'squat-sumo-haltere': '0152',
  'squat-halteres-entre-les-jambes': '0152',
  'leg-extension': '0142',
  'leg-press': '0127',
  'presse-a-cuisses-inclinee': '0127',
  'fentes-inversees': '0129',
  'reverse-lunge-barre': '0128',
  'leg-curl-couche': '0117',
  'leg-curl-assis': '0119',
  'leg-curl-debout': '0120',
  'glute-bridge': '0109',
  'pont-fessier-pause-longue': '0109',
  'superman': '0105',
  'cable-kickback': '0112',
  'hip-abduction-machine': '0156',
  'adduction-machine': '0157',
  'adduction-cable': '0135',
  'mollets-debout-machine': '0282',
  'mollets-debout-barre': '0281',
  'mollets-assis-machine': '0279',
  'mollets-presse-a-cuisses': '0273',

  // ─── Abdos ─────────────────────────────────────────────────────────────────
  'reverse-crunch': '0287',
  'decline-sit-up': '0292',
  'bicycle-crunch': '0284',
  'releve-de-jambes': '0021',
  'side-plank': '0113',
};

// Noms utilisés par les séances types (workoutTemplates.js) qui diffèrent du
// catalogue : on les rattache à l'exercice équivalent.
const ALIASES = {
  'curl-biceps': 'curl-halteres',
  'extension-triceps': 'extension-triceps-haltere',
  'leg-curl': 'leg-curl-couche',
  'mollets-debout': 'mollets-debout-machine',
};

// Démo de l'exercice, ou null :
//  - { frames: [position 1, position 2] } : dessins (prioritaires) ;
//  - { figure: spec } : mannequin animé (calisthénie, échauffements), quand
//    aucun dessin fiable n'existe.
export function getExerciseDemo(exercise) {
  if (!exercise) return null;
  if (exercise.demoFigure && !exercise.name) return { figure: exercise.demoFigure };
  if (!exercise.name) return null;
  const key = normalizeId(exercise.name);
  const id = DEMOS[key] || DEMOS[ALIASES[key]];
  if (id) return { frames: [1, 2].map((n) => `${DRAWINGS_PATH}/${id}-${n}.webp`) };
  const figure = exercise.demoFigure || catalogEntryFor(exercise)?.demoFigure;
  return figure ? { figure } : null;
}

// Exposé pour les tests (validation des correspondances).
export const __DEMOS = DEMOS;
export const __ALIASES = ALIASES;
