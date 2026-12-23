'use strict';

const User           = require('../models/User');
const Workout        = require('../models/Workout');
const ExerciseRecord = require('../models/ExerciseRecord');
const WeightHistory  = require('../models/WeightHistory');
const CloudItem      = require('../models/CloudItem');
const Friendship     = require('../models/Friendship');
const StreakGroup    = require('../models/StreakGroup');
const ActivityEvent  = require('../models/ActivityEvent');
const WorkoutLobby   = require('../models/WorkoutLobby');
const UserBlock      = require('../models/UserBlock');
const Report         = require('../models/Report');

// Champs du compte copiés dans l'export. Un champ ajouté au modèle doit être
// rangé dans une des deux listes (exportDonnees.test.js).
const EXPORTED_FIELDS = [
  'pseudo', 'name', 'discriminator', 'email', 'isVerified', 'createdAt', 'updatedAt', 'lastActiveAt',
  'healthConsentAt', 'birthdate', 'isBirthdateSet', 'age', 'sexe', 'poids', 'poidsCible', 'taille',
  'niveauSportif', 'objectif', 'rythme', 'equipements',
  'xp', 'level', 'rank', 'inventory', 'streakGels',
  'totalWorkoutMinutes', 'totalChestsOpened', 'totalMultiSessions', 'totalShakesSent', 'totalSetsCompleted',
  'unlockedTitles', 'equippedTitle', 'unlockedCosmetics', 'equippedFrame',
  'achievements', 'showcasedAchievements', 'showcasedRecords',
  'referralCode', 'referralRewardsGiven', 'hasCompletedOnboarding',
];
// Secrets, identifiants techniques, compteurs internes et comptes tiers.
const LEFT_OUT_FIELDS = [
  '_id', '__v', 'password', 'passwordChangedAt', 'googleId', 'pushToken', 'referredBy', 'isTestBot',
  'verificationCode', 'verifyAttempts', 'codeAttempts', 'codeAttemptsSince', 'resetPasswordCode',
  'codeExpires', 'lastCodeSentAt', 'lastBirthdayRewardedYear', 'xpFloor', 'xpFloorAt',
  'consecutiveStreakGelSaves', 'lastActivityFeedCheckAt', 'referrerRewardSettled',
];

const pick = (doc, fields) => Object.fromEntries(fields.filter((f) => doc[f] !== undefined).map((f) => [f, doc[f]]));

/**
 * Copie des données du compte connecté. Les autres comptes n'y figurent pas :
 * les amitiés, les groupes et les séances Multi sont réduits à des dates et à
 * des nombres.
 * @returns l'export, ou null si le compte n'existe pas
 */
async function exportAccount(userId) {
  const user = await User.findById(userId).lean();
  if (!user) return null;

  const mine = { user: user._id };
  const [workouts, records, weights, cloud, friendships, group, events, lobbies, blocks, reports] = await Promise.all([
    Workout.find(mine).select('-user -__v').sort({ date: 1 }).lean(),
    ExerciseRecord.find(mine).select('-user -__v').sort({ createdAt: 1 }).lean(),
    WeightHistory.find(mine).select('-_id weight date').sort({ date: 1 }).lean(),
    CloudItem.find({ ...mine, deleted: { $ne: true } }).select('-_id kind data updatedAt').sort({ kind: 1, updatedAt: 1 }).lean(),
    Friendship.find({ $or: [{ requester: user._id }, { recipient: user._id }] }).sort({ createdAt: 1 }).lean(),
    StreakGroup.findOne({ members: user._id }).select('members currentStreak').lean(),
    ActivityEvent.find({ actor: user._id }).select('type message payload createdAt reactions').sort({ createdAt: 1 }).lean(),
    WorkoutLobby.find({ 'members.user': user._id }).select('status creationDate memberCount xpBonusPercent').sort({ creationDate: 1 }).lean(),
    UserBlock.find({ blocker: user._id }).select('createdAt').sort({ createdAt: 1 }).lean(),
    Report.find({ reporter: user._id }).select('reason text status createdAt').sort({ createdAt: 1 }).lean(),
  ]);
  const saved = (kind) => cloud.filter((c) => c.kind === kind).map((c) => ({ ...c.data, sauvegardeLe: c.updatedAt }));

  return {
    application: 'Athly',
    exporteLe: new Date(),
    profil: {
      ...pick(user, EXPORTED_FIELDS),
      connexionGoogle: Boolean(user.googleId),
      notificationsActives: Boolean(user.pushToken),
      parraine: Boolean(user.referredBy),
    },
    seances: workouts,
    records,
    poids: weights,
    sauvegardes: {
      historique: saved('logs'),
      seancesEnregistrees: saved('savedWorkouts'),
      exercicesPersonnels: saved('customExercises'),
      preferences: saved('prefs'),
    },
    social: {
      amities: friendships.map((f) => ({
        statut: f.status, depuis: f.createdAt, niveau: f.friendshipLevel, xp: f.friendshipXp,
        demandeEnvoyeeParMoi: String(f.requester) === String(user._id),
      })),
      groupe: group ? { nombreDeMembres: group.members.length, serie: group.currentStreak } : null,
      activite: events.map((e) => ({
        type: e.type, message: e.message, details: e.payload, date: e.createdAt, nombreDeReactions: e.reactions.length,
      })),
      seancesMulti: lobbies.map((l) => ({
        statut: l.status, date: l.creationDate, nombreDeParticipants: l.memberCount, bonusXp: l.xpBonusPercent,
      })),
      blocages: blocks.map((b) => ({ date: b.createdAt })),
      signalementsEnvoyes: reports.map((r) => ({ motif: r.reason, texte: r.text, statut: r.status, date: r.createdAt })),
    },
  };
}

module.exports = { exportAccount, EXPORTED_FIELDS, LEFT_OUT_FIELDS };
