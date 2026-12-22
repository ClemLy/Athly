const Joi = require('joi');

/**
 * SCHÉMAS DE VALIDATION UTILISATEUR
 * Assure que les données de profil respectent les formats attendus.
 */
const userSchemas = {
  updateProfile: Joi.object({
    // Mêmes règles qu'à l'inscription (pas de "#", séparateur du tag Pseudo#1234)
    pseudo: Joi.string().trim().min(2).max(30).pattern(/^[^#<>]+$/).pattern(/^[\p{L}\p{N}\p{P}\p{S}\p{Zs}]+$/u, "printable").messages({
      "string.min":          "Le pseudo doit contenir au moins 2 caractères.",
      "string.max":          "Le pseudo ne peut pas dépasser 30 caractères.",
      "string.pattern.base": "Le pseudo ne peut pas contenir les caractères # < >.",
      "string.pattern.name": "Le pseudo contient des caractères non autorisés.",
      "string.empty":        "Le pseudo est obligatoire.",
    }),
    name: Joi.string().trim().min(2).max(30),
    age: Joi.number().min(15).max(100).allow(null),
    sexe: Joi.string().valid("H", "F", "Autre").allow(null),
    poids: Joi.number().min(30).max(250).allow(null),
    taille: Joi.number().min(100).max(250).allow(null),
    poidsCible: Joi.number().min(30).max(250).allow(null),
    equipements: Joi.array().items(Joi.string().max(60)).max(50),
    niveauSportif: Joi.string().valid("Débutant", "Intermédiaire", "Avancé"),
    objectif: Joi.string().valid("prise de masse", "perte de poids", "entretien", "force").allow(null),
    rythme: Joi.number().min(1).max(7).allow(null),
    // Accord donné à la saisie de données physiques (voir utils/healthConsent.js)
    healthConsent: Joi.boolean().valid(true),
  }),

  updateFrame: Joi.object({
    shapeId: Joi.string().max(40).required(),
    colorId: Joi.string().max(40).required(),
  }),

  updateShowcase: Joi.object({
    achievementIds: Joi.array().items(Joi.string().max(60)).max(3).required(),
  }),

  updateRecordsShowcase: Joi.object({
    exerciseNames: Joi.array().items(Joi.string().max(80)).max(6).required(),
  }),

  registerPushToken: Joi.object({
    // null explicite = désenregistrement (permissions révoquées côté client)
    pushToken: Joi.string().max(200).allow(null).required(),
  }),

  // Synchronisation XP local → backend (voir user.service.js → syncXp).
  // Borne haute large mais finie : le clamp fin (xpForLevel(200)) est fait
  // côté service, cette borne Joi n'est qu'un garde-fou anti-payload absurde.
  syncXp: Joi.object({
    xp: Joi.number().integer().min(0).max(100000000).required(),
  }),
};

module.exports = userSchemas;