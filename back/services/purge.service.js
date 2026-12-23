'use strict';

const User           = require('../models/User');
const Workout        = require('../models/Workout');
const ExerciseRecord = require('../models/ExerciseRecord');
const WeightHistory  = require('../models/WeightHistory');
const CloudItem      = require('../models/CloudItem');
const ActivityEvent  = require('../models/ActivityEvent');
const StreakGroup    = require('../models/StreakGroup');
const WorkoutLobby   = require('../models/WorkoutLobby');
const Report         = require('../models/Report');
const userService    = require('./user.service');

// Durées de conservation : voir docs/DONNEES-PERSONNELLES.md.
const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS = { unverified: 30, activity: 90, shakes: 30, lobbies: 7, reports: 183 };

const hasContent = async (user) => (await Promise.all(
  [Workout, CloudItem, ExerciseRecord, WeightHistory].map((model) => model.exists({ user })),
)).some(Boolean);

/**
 * Purge les données arrivées en fin de conservation. Par défaut, simule : rien
 * n'est écrit. Ne renvoie que des nombres.
 */
async function purge({ apply = false, now = new Date() } = {}) {
  const before = (days) => new Date(now.getTime() - days * DAY_MS);

  // isVerified: false exact : un ancien compte sans ce champ n'est pas concerné.
  // Un code demandé récemment montre que quelqu'un essaie encore de confirmer.
  const unverified = {
    isVerified: false,
    createdAt: { $lt: before(DAYS.unverified) },
    $or: [{ lastCodeSentAt: null }, { lastCodeSentAt: { $lt: before(DAYS.unverified) } }],
  };
  let accounts = 0;
  for (const { _id } of await User.find(unverified).select('_id').lean()) {
    if (await hasContent(_id)) continue;
    if (apply) {
      // Le filtre est rejoué : un compte confirmé entre-temps n'est pas supprimé.
      if (!await User.findOneAndDelete({ _id, ...unverified })) continue;
      await userService.deleteLinkedData(_id);
    }
    accounts += 1;
  }

  const oldEvents = { createdAt: { $lt: before(DAYS.activity) } };
  const oldShakes = { date: { $lt: before(DAYS.shakes) } };
  // Les séances Multi terminées restent : des trophées et des titres les comptent.
  const oldLobbies = { status: { $in: ['waiting', 'active'] }, updatedAt: { $lt: before(DAYS.lobbies) } };

  // Six mois après traitement. Un signalement à traiter n'est jamais supprimé ici.
  const oldReports = { status: 'handled', handledAt: { $lt: before(DAYS.reports) } };

  const events = await ActivityEvent.countDocuments(oldEvents);
  const [shakeCount] = await StreakGroup.aggregate([
    { $unwind: '$shakes' }, { $match: { 'shakes.date': oldShakes.date } }, { $count: 'n' },
  ]);
  const lobbies = await WorkoutLobby.countDocuments(oldLobbies);
  const reports = await Report.countDocuments(oldReports);

  if (apply) {
    await ActivityEvent.deleteMany(oldEvents);
    await StreakGroup.updateMany({ shakes: { $elemMatch: oldShakes } }, { $pull: { shakes: oldShakes } }, { timestamps: false });
    await WorkoutLobby.deleteMany(oldLobbies);
    await Report.deleteMany(oldReports);
  }

  return { accounts, events, shakes: shakeCount?.n || 0, lobbies, reports };
}

function report(counts, apply) {
  return `[purge] ${apply ? 'appliquée' : 'simulation'} : comptes non confirmés ${counts.accounts}, `
    + `événements ${counts.events}, secousses ${counts.shakes}, séances Multi abandonnées ${counts.lobbies}, `
    + `signalements traités ${counts.reports}`;
}

// Lancée au démarrage puis chaque jour, seulement si PURGE_AUTO=true.
function schedulePurge(env = process.env) {
  if (env.PURGE_AUTO !== 'true') return null;
  const run = () => purge({ apply: true })
    .then((counts) => console.log(report(counts, true)))
    .catch((err) => console.error(`[purge] échec : ${err.name}`));
  run();
  const timer = setInterval(run, DAY_MS);
  timer.unref();
  return timer;
}

module.exports = { purge, report, schedulePurge };
