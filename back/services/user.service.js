const { Types }      = require("mongoose");
const User           = require("../models/User");
const Workout        = require("../models/Workout");
const ExerciseRecord = require("../models/ExerciseRecord");
const Friendship     = require("../models/Friendship");
const StreakGroup    = require("../models/StreakGroup");
const ActivityEvent  = require("../models/ActivityEvent");
const WeightHistory  = require("../models/WeightHistory");
const WorkoutLobby   = require("../models/WorkoutLobby");
const CloudItem      = require("../models/CloudItem");
const UserBlock      = require("../models/UserBlock");
const Report         = require("../models/Report");
const { accountXp } = require("../utils/accountXp");
const { HEALTH_FIELDS, consentRequired, changesHealthData } = require("../utils/healthConsent");

function userNotFound() {
  const err = new Error("Ce compte est introuvable.");
  err.statusCode = 404;
  err.code = "USER_NOT_FOUND";
  return err;
}

// Formes et couleurs de cadre qui ne s'obtiennent qu'en réclamant un cosmétique
// Unique (voir CLAIMABLE_COSMETICS dans inventory.controller.js). Les autres
// cadres se débloquent par niveau, côté application.
const UNIQUE_FRAME_SHAPES = { dragonfang: "FRAME_SHAPE_DRAGONFANG" };
const UNIQUE_FRAME_COLORS = { bloodsang: "FRAME_COLOR_BLOODSANG" };

/**
 * Service gérant la logique liée aux utilisateurs (profil, progression, XP).
 */
// ─── Plafond de vraisemblance de l'XP synchronisée ───────────────────────────
// L'XP est calculée sur le téléphone (local-first) : sans garde, une seule
// requête suffisait à s'offrir le niveau 200 et la tête du classement. Le
// plafond grandit avec l'ancienneté du compte, à un rythme qu'aucun joueur
// réel n'atteint (2 séances XP par jour, quêtes, objets, coupons compris) :
// un vrai joueur n'est jamais bridé, un compte neuf ne peut pas tricher.
// Désactivé en développement local pour garder les outils de test.
const XP_CEILING_PER_DAY = 15000;
const DAY_MS = 24 * 60 * 60 * 1000;

function plausibleXpCeiling(createdAt, now = Date.now()) {
  if (require("../config/env").nodeEnv === "development") return Infinity;
  const created = createdAt ? new Date(createdAt).getTime() : now;
  const days = Math.max(0, Math.floor((now - created) / DAY_MS));
  return (days + 1) * XP_CEILING_PER_DAY;
}

// Date de mise en ligne de sync-xp (commit du 2026-07-10) : à partir de là,
// le serveur ajoute l'XP de chaque séance terminée en plus du total envoyé.
const SYNC_XP_RELEASE = new Date('2026-07-10T00:00:00.000Z');

// XP que l'ancien finalizeWorkout a ajoutée pour la dernière séance terminée
// depuis SYNC_XP_RELEASE (serverXpAdded absent). Les ajouts précédents ont été
// absorbés par le max des synchronisations suivantes : seul le dernier peut
// encore être compté deux fois. Règle de l'ancien code : séance courte 0,
// moins de 15 min ÷ 10.
async function legacyLastAddedXp(userId) {
  const last = await Workout.findOne({
    user: userId,
    status: { $in: Workout.FINAL_STATUSES },
    serverXpAdded: { $exists: false },
    updatedAt: { $gte: SYNC_XP_RELEASE },
  }).sort({ completedAt: -1, updatedAt: -1 })
    .select('xpEarned durationSeconds shortSession').lean();
  if (!last) return 0;
  const xp = Number(last.xpEarned) || 0;
  const duration = Number(last.durationSeconds) || 0;
  if (last.shortSession || duration < 300) return 0;
  return duration < 900 ? Math.round(xp / 10) : xp;
}

class UserService {
  /**
   * Récupère le profil complet d'un utilisateur sans son mot de passe.
   * @param {string} userId - L'ID de l'utilisateur.
   */
  async getUserProfile(userId) {
    // .select("-password") permet d'exclure le champ mot de passe par sécurité
    const user = await User.findById(userId).select("-password");
    if (!user) throw userNotFound();

    // Génération lazy pour les comptes antérieurs au parrainage à l'inscription :
    // tout utilisateur qui consulte son profil obtient son code une fois pour toutes.
    if (!user.referralCode) {
      const { uniqueReferralCode } = require("./auth.service");
      user.referralCode = await uniqueReferralCode();
      await user.save();
    }

    // Génération lazy du tag Discord (Section III) pour les comptes créés
    // avant cette fonctionnalité — même idiome que referralCode ci-dessus.
    if (!user.discriminator) {
      const { uniqueDiscriminator } = require("./auth.service");
      user.discriminator = await uniqueDiscriminator(user.pseudo);
      await user.save();
    }

    // Présence : getMe est appelé à chaque focus d'écran côté front, ce qui
    // en fait un signal "activité récente" fiable pour la Météo des séances
    // (statut 🔥 Prêt) sans avoir besoin d'un endpoint de heartbeat dédié.
    // Fire-and-forget : ne doit jamais retarder ni faire échouer la réponse.
    User.updateOne({ _id: userId }, { $set: { lastActiveAt: new Date() } }).catch(() => {});

    return user;
  }

  /**
   * Met à jour les informations de l'utilisateur.
   * @param {string} userId - L'ID de l'utilisateur.
   * @param {Object} updateData - Les données à modifier (poids, taille, etc.).
   */
  async updateUser(userId, { healthConsent, ...updateData }) {
    if (HEALTH_FIELDS.some((field) => updateData[field] != null)) {
      const current = await User.findById(userId).select([...HEALTH_FIELDS, "healthConsentAt"]).lean();
      if (!current) throw userNotFound();
      if (changesHealthData(updateData, current) && !current.healthConsentAt) {
        if (!healthConsent) throw consentRequired();
        updateData.healthConsentAt = new Date();
      }
    }

    // Changement de pseudo : le tag #1234 doit rester unique pour ce pseudo.
    // On garde le tag actuel s'il est libre, sinon on en tire un nouveau.
    if (updateData.pseudo) {
      const current = await User.findById(userId).select("pseudo discriminator").lean();
      if (!current) throw userNotFound();
      const samePseudo = String(current.pseudo || "").toLowerCase() === updateData.pseudo.toLowerCase();
      if (!samePseudo) {
        const taken = await User.exists({ pseudo: updateData.pseudo, discriminator: current.discriminator, _id: { $ne: userId } })
          .collation({ locale: "en", strength: 2 });
        if (taken || !current.discriminator) {
          const { uniqueDiscriminator } = require("./auth.service");
          updateData = { ...updateData, discriminator: await uniqueDiscriminator(updateData.pseudo) };
        }
      }
    }

    // Seuls les champs validés par Joi (user.validator.js) sont modifiés. null
    // efface la donnée : le champ est retiré du document.
    const entries = Object.entries(updateData);
    const toSet   = entries.filter(([, value]) => value !== null);
    const toUnset = entries.filter(([, value]) => value === null);
    const updatedUser = await User.findByIdAndUpdate(userId, {
      ...(toSet.length   && { $set:   Object.fromEntries(toSet) }),
      ...(toUnset.length && { $unset: Object.fromEntries(toUnset.map(([key]) => [key, 1])) }),
    }, {
      returnDocument: "after",
      runValidators: true, // Force la validation des enums dans le schéma
    }).select("-password");
    if (!updatedUser) throw userNotFound();

    return updatedUser;
  }

  /**
   * Suppression définitive du compte (RGPD, droit à l'effacement).
   * Efface TOUTES les données personnelles liées au compte, pas seulement le
   * document User : séances, records, pesées, amitiés, présence dans les
   * groupes et lobbys, événements et réactions du flux d'activité.
   * Les références restantes chez d'autres utilisateurs (filleuls) sont
   * détachées pour ne laisser aucun identifiant orphelin.
   * @param {string} userId
   */
  async deleteAccount(userId) {
    await this.deleteLinkedData(userId);
    await User.findByIdAndDelete(userId);
  }

  /** Efface ou détache tout ce qui désigne le compte, sauf le document User. */
  async deleteLinkedData(userId) {
    const id = new Types.ObjectId(String(userId));

    await Promise.all([
      ExerciseRecord.deleteMany({ user: id }),
      Workout.deleteMany({ user: id }),
      WeightHistory.deleteMany({ user: id }),
      CloudItem.deleteMany({ user: id }),
      Friendship.deleteMany({ $or: [{ requester: id }, { recipient: id }] }),
      ActivityEvent.deleteMany({ actor: id }),
      ActivityEvent.updateMany({ "reactions.user": id }, { $pull: { reactions: { user: id } } }),
      StreakGroup.updateMany(
        { $or: [{ members: id }, { pendingInvites: id }, { shameBreakers: id }, { "shakes.from": id }] },
        { $pull: { members: id, pendingInvites: id, shameBreakers: id, shakes: { from: id } } },
      ),
      StreakGroup.updateMany({ "shakes.to": id }, { $pull: { shakes: { to: id } } }),
      WorkoutLobby.updateMany(
        { "members.user": id },
        [
          { $set: { members: { $filter: { input: "$members", cond: { $ne: ["$$this.user", id] } } } } },
          { $set: { memberCount: { $size: "$members" } } },
        ],
        { updatePipeline: true },
      ),
      WorkoutLobby.updateMany(
        { $or: [{ "invitedUsers.user": id }, { "invitedUsers.by": id }] },
        { $pull: { invitedUsers: { $or: [{ user: id }, { by: id }] } } },
      ),
      User.updateMany({ referredBy: id }, { $set: { referredBy: null } }),
      UserBlock.deleteMany({ $or: [{ blocker: id }, { blocked: id }] }),
      Report.deleteMany({ $or: [{ reporter: id }, { reported: id }] }),
    ]);

    // Nettoyage des conteneurs devenus vides ou incohérents
    await Promise.all([
      StreakGroup.deleteMany({ members: { $size: 0 } }),
      WorkoutLobby.deleteMany({ $or: [{ creatorId: id }, { members: { $size: 0 } }] }),
    ]);
  }

  /**
   * Efface les données physiques et retire l'accord. La date de naissance peut
   * être saisie de nouveau, sans second cadeau (voir reward.controller.js).
   */
  async deleteHealthData(userId) {
    const unset = Object.fromEntries([...HEALTH_FIELDS, "birthdate"].map((field) => [field, 1]));
    await WeightHistory.deleteMany({ user: userId });
    const user = await User.findByIdAndUpdate(
      userId,
      { $unset: unset, $set: { healthConsentAt: null, isBirthdateSet: false } },
      { returnDocument: "after" },
    ).select("-password");
    if (!user) throw userNotFound();
    return user;
  }

  /**
   * Met à jour atomiquement la vitrine de trophées (max 3 IDs).
   * Les IDs sont filtrés sur le catalogue unifié (backend + local) et sur les
   * trophées du compte : aucune valeur arbitraire ne peut être stockée puis
   * affichée chez un ami.
   * @param {string} userId
   * @param {string[]} achievementIds
   */
  async updateShowcase(userId, achievementIds) {
    const { ACHIEVEMENT_CATALOG } = require('../controllers/reward.controller');
    const { LOCAL_TROPHY_CATALOG } = require('../data/localTrophyCatalog');

    const owner = await User.findById(userId).select('achievements showcasedAchievements').lean();
    if (!owner) throw userNotFound();
    // Un trophée déjà affiché reste acceptable même s'il n'est pas dans les
    // trophées du compte : seule la liste envoyée par le client le retire.
    const allowed = new Set([
      ...(owner.achievements || []).map((a) => a.achievementId),
      ...(owner.showcasedAchievements || []),
    ]);

    const validIds = [...new Set(achievementIds)]
      .filter((id) => (ACHIEVEMENT_CATALOG[id] || LOCAL_TROPHY_CATALOG[id]) && allowed.has(id))
      .slice(0, 3);

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: { showcasedAchievements: validIds } },
      { returnDocument: 'after', runValidators: true },
    ).select('showcasedAchievements');
    if (!updatedUser) throw userNotFound();
    return updatedUser;
  }

  /**
   * Met à jour atomiquement les records d'exercices mis en avant (max 6).
   * Seuls des exercices pour lesquels l'utilisateur a AU MOINS un
   * ExerciseRecord sont acceptés — impossible de mettre en avant un
   * exercice jamais pratiqué. L'ordre saisi est conservé (ordre d'affichage).
   * @param {string} userId
   * @param {string[]} exerciseNames
   */
  async updateRecordsShowcase(userId, exerciseNames) {
    const ExerciseRecord = require('../models/ExerciseRecord');

    const dedup = [...new Set(exerciseNames)].slice(0, 6);
    const owned = await ExerciseRecord.distinct('exerciceNom', { user: userId, exerciceNom: { $in: dedup } });
    const ownedSet = new Set(owned);
    const validNames = dedup.filter((n) => ownedSet.has(n));

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: { showcasedRecords: validNames } },
      { returnDocument: 'after', runValidators: true },
    ).select('showcasedRecords');
    if (!updatedUser) throw userNotFound();
    return updatedUser;
  }

  /**
   * Met à jour atomiquement le cadre de profil équipé (forme + couleur).
   * @param {string} userId
   * @param {string} shapeId
   * @param {string} colorId
   */
  async updateEquippedFrame(userId, shapeId, colorId) {
    const required = [
      Object.hasOwn(UNIQUE_FRAME_SHAPES, shapeId) ? UNIQUE_FRAME_SHAPES[shapeId] : null,
      Object.hasOwn(UNIQUE_FRAME_COLORS, colorId) ? UNIQUE_FRAME_COLORS[colorId] : null,
    ].filter(Boolean);
    if (required.length > 0) {
      const owner = await User.findById(userId).select('unlockedCosmetics').lean();
      if (!owner) throw userNotFound();
      const unlocked = owner.unlockedCosmetics || [];
      if (required.some((flag) => !unlocked.includes(flag))) {
        const err = new Error("Ce cadre n'est pas encore débloqué.");
        err.statusCode = 403;
        throw err;
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: { 'equippedFrame.shapeId': shapeId, 'equippedFrame.colorId': colorId } },
      { returnDocument: 'after', runValidators: true },
    ).select('equippedFrame');
    if (!updatedUser) throw userNotFound();
    return updatedUser;
  }

  /**
   * Enregistre (ou efface, si null) le token Expo Push de l'appareil courant.
   * @param {string} userId
   * @param {string|null} pushToken
   */
  async registerPushToken(userId, pushToken) {
    // Un appareil ne reçoit que les notifications du dernier compte connecté.
    if (pushToken) {
      await User.updateMany({ pushToken, _id: { $ne: userId } }, { $set: { pushToken: null } });
    }
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: { pushToken } },
      { returnDocument: 'after' },
    ).select('pushToken');
    if (!updatedUser) throw userNotFound();
    return updatedUser;
  }

  /**
   * Marque le tutoriel/onboarding comme terminé pour cet utilisateur.
   * Idempotent : rejouer ne change rien une fois le flag à true. Le client
   * appelle ceci en best-effort à la fin (ou au skip) du tutoriel — la vérité
   * immédiate reste AsyncStorage, ce flag backend sert la cohérence
   * inter-appareils (voir TutorialContext.js).
   * @param {string} userId
   */
  async completeOnboarding(userId) {
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: { hasCompletedOnboarding: true } },
      { returnDocument: 'after' },
    ).select('hasCompletedOnboarding');
    if (!updatedUser) throw userNotFound();
    return updatedUser;
  }

  /**
   * Synchronise l'XP totale calculée localement (front, AsyncStorage-first)
   * vers user.xp/level backend — Source de Vérité pour tout ce qui est gated
   * côté serveur (coffres niveau 11+, conditions de titres comme PERFORM_LEVEL_50).
   *
   * Sans ce point de synchro explicite, le niveau backend dérive silencieusement
   * de celui vécu par le joueur : `finalizeWorkout` calcule sa PROPRE xp
   * (anti-cheat serveur, à partir des exercices soumis) plutôt que d'adopter
   * l'xp locale — les deux ledgers divergent avec le temps.
   *
   * Sécurité : XP en lecture seule ratchet (ne redescend jamais) — un sync
   * redondant ou tardif ne peut jamais effacer une progression déjà actée.
   * Bornée à xpForLevel(MAX_LEVEL) pour rejeter tout payload absurde (la
   * validation Joi en amont ne fait qu'un garde-fou grossier).
   *
   * @param {string} userId
   * @param {number} submittedXp — XP cumulée locale (jamais un delta)
   * @returns {{ level, xp, rank, newlyUnlockedTitles }}
   */
  async syncXp(userId, submittedXp) {
    const { levelFromXP, getRankForLevel, xpForLevel, MAX_LEVEL } = require('../utils/levelHelpers');

    // Compte sauvegardé : l'XP se calcule à partir des séances sauvegardées,
    // pas du total envoyé (voir recomputeXpFromBackup).
    if (await CloudItem.exists({ user: userId, kind: 'logs' })) {
      return this.recomputeXpFromBackup(userId);
    }

    const user = await User.findById(userId).select('xp level rank createdAt');
    if (!user) throw userNotFound();

    const ceiling = Math.min(xpForLevel(MAX_LEVEL), plausibleXpCeiling(user.createdAt));
    const clampedXp = Math.max(0, Math.min(submittedXp, ceiling));
    const nextXp = Math.max(user.xp || 0, clampedXp);

    let newlyUnlockedTitles = [];

    if (nextXp !== user.xp) {
      user.xp    = nextXp;
      user.level = levelFromXP(nextXp);
      user.rank  = getRankForLevel(user.level);
      await user.save();

      // Require tardif : évite le cycle user.service ↔ title.controller au
      // chargement des modules (voir même idiome dans reward.controller.js).
      try {
        const { checkAndUnlockTitles } = require('../controllers/title.controller');
        newlyUnlockedTitles = await checkAndUnlockTitles(userId);
      } catch (_) {
        // best-effort — la synchro XP elle-même ne doit jamais échouer pour ça.
      }
    }

    return {
      level: user.level,
      xp:    user.xp,
      rank:  user.rank,
      newlyUnlockedTitles,
    };
  }

  /**
   * XP du compte = max(xpFloor, entrées couvertes) + entrées ajoutées depuis,
   * plafonné par l'ancienneté (voir utils/accountXp.js et la décision 0004).
   * xpFloor est l'XP connue avant la sauvegarde du compte : il évite qu'une
   * synchronisation depuis un historique partiel (ou un appareil neuf) fasse
   * baisser l'XP. Supprimer une séance couverte ne descend pas sous ce plancher.
   *
   * Avant ce calcul, l'XP du compte pouvait compter la dernière séance deux
   * fois (total envoyé par l'app, puis ajout du serveur). xpFloor la retire.
   * @param {string} userId
   */
  async recomputeXpFromBackup(userId) {
    const { levelFromXP, getRankForLevel, xpForLevel, MAX_LEVEL } = require('../utils/levelHelpers');
    const user = await User.findById(userId).select('xp level rank createdAt xpFloor xpFloorAt');
    if (!user) throw userNotFound();
    await this.ensureXpFloor(user);

    const items = await CloudItem.find({ user: userId, kind: 'logs', deleted: false })
      .select('clientId data.xpEarned data.date data.name data.debug data.aboveFloor data.serverWorkoutId -_id')
      .lean();
    const logs = items.map((i) => ({ ...i.data, id: i.clientId }));
    const ceiling = Math.min(xpForLevel(MAX_LEVEL), plausibleXpCeiling(user.createdAt));
    const nextXp = Math.round(Math.min(accountXp(logs, user.xpFloor, user.xpFloorAt), ceiling));

    let newlyUnlockedTitles = [];
    if (nextXp !== user.xp) {
      user.xp    = nextXp;
      user.level = levelFromXP(nextXp);
      user.rank  = getRankForLevel(user.level);
      await user.save();
      try {
        const { checkAndUnlockTitles } = require('../controllers/title.controller');
        newlyUnlockedTitles = await checkAndUnlockTitles(userId);
      } catch (_) {
        // best-effort
      }
    }
    return { level: user.level, xp: user.xp, rank: user.rank, newlyUnlockedTitles };
  }

  /**
   * Mémorise une fois pour toutes l'XP acquise avant la sauvegarde du compte,
   * sans le double comptage : XP du compte − XP ajoutée par le serveur pour
   * la dernière séance terminée depuis l'arrivée de sync-xp. Estimation :
   * l'écart possible est de l'ordre d'une séance. Doit être appelée
   * AVANT le premier recalcul (qui remplace user.xp). Idempotent.
   * @param {import('mongoose').Document} user — avec xp, xpFloor
   */
  async ensureXpFloor(user) {
    if (user.xpFloor != null) return user.xpFloor;
    const lastAdded = await legacyLastAddedXp(user._id);
    user.xpFloor = Math.max(0, Math.round((user.xp || 0) - lastAdded));
    user.xpFloorAt = new Date();
    await User.updateOne(
      { _id: user._id, xpFloor: null },
      { $set: { xpFloor: user.xpFloor, xpFloorAt: user.xpFloorAt } },
    );
    return user.xpFloor;
  }

  async addExperience(userId, xpAmount) {
    const user = await User.findById(userId);
    user.xp += xpAmount;

    // Logique simple : tous les 1000 XP, on gagne un niveau
    const newLevel = Math.floor(user.xp / 1000) + 1;
    if (newLevel > user.level) {
      user.level = newLevel;
    }

    await user.save();
    return { xp: user.xp, level: user.level };
  }
}

module.exports = new UserService();
module.exports.plausibleXpCeiling = plausibleXpCeiling;
module.exports.XP_CEILING_PER_DAY = XP_CEILING_PER_DAY;