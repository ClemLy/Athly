'use strict';

// ── Courbe de progression exponentielle ──────────────────────────────────────
// Formule identique au front-end (stats.service.js).
//
//   xpForLevel(n)  → XP cumulatif total requis pour atteindre le niveau n
//   levelFromXP(x) → niveau correspondant à x XP cumulatifs (binary search)
//
// Repères :  L1 ≈ 140 XP  |  L10 ≈ 1 604 XP  |  L100 ≈ 85 000 XP  |  L200 ≈ 1 720 000 XP
// Objectif : niveau 100 atteignable en ~1 an avec entraînement régulier + streaks.
// ─────────────────────────────────────────────────────────────────────────────

const BASE_LEVEL_XP = 4665;
const XP_RATE       = 1.03;
const MAX_LEVEL     = 200;

function xpForLevel(n) {
  if (n <= 0) return 0;
  return Math.round(BASE_LEVEL_XP * (Math.pow(XP_RATE, Math.min(MAX_LEVEL, n)) - 1));
}

function levelFromXP(totalXP) {
  if (!totalXP || totalXP <= 0) return 0;
  let lo = 0, hi = MAX_LEVEL, level = 0;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (xpForLevel(mid) <= totalXP) { level = mid; lo = mid + 1; }
    else hi = mid - 1;
  }
  return level;
}

// Correspondance niveau → rang (ordre décroissant : premier match gagné).
// Source de vérité unique — utilisée partout où le rang doit être recalculé
// après un changement de niveau (coffres, bonus de groupe, coupon, debug).
const RANK_THRESHOLDS = [
  { min: 200, rank: 'ATHLY GOD'    },
  { min: 171, rank: 'Légende'      },
  { min: 141, rank: 'Grand Maître' },
  { min: 111, rank: 'Maître'       },
  { min:  91, rank: 'Élite'        },
  { min:  71, rank: 'Warrior'      },
  { min:  51, rank: 'Compétiteur'  },
  { min:  31, rank: 'Athlète'      },
  { min:  11, rank: 'Initié'       },
  { min:   1, rank: 'Novice'       },
];

function getRankForLevel(level) {
  const match = RANK_THRESHOLDS.find((t) => level >= t.min);
  return match ? match.rank : 'Novice';
}

// Mêmes calculs en expressions MongoDB, pour changer XP, niveau et rang dans une
// seule écriture. Le niveau est le nombre de paliers atteints.
const LEVEL_THRESHOLDS = Array.from({ length: MAX_LEVEL }, (_, i) => xpForLevel(i + 1));

const levelFromXPExpr = (xp) => ({
  $size: { $filter: { input: LEVEL_THRESHOLDS, as: 'palier', cond: { $lte: ['$$palier', xp] } } },
});

const rankForLevelExpr = (level) => ({
  $switch: {
    branches: RANK_THRESHOLDS.map((t) => ({ case: { $gte: [level, t.min] }, then: t.rank })),
    default: 'Novice',
  },
});

module.exports = { xpForLevel, levelFromXP, levelFromXPExpr, getRankForLevel, rankForLevelExpr, MAX_LEVEL };
