const Joi = require('joi');
const { REASONS } = require('../models/Report');

const userId = Joi.string().required().messages({ 'any.required': 'Ce compte est introuvable.' });

const moderationSchemas = {
  block: Joi.object({ userId }),
  report: Joi.object({
    userId,
    reason: Joi.string().valid(...REASONS).required().messages({
      'any.required': 'Choisis un motif.',
      'any.only': 'Choisis un motif proposé.',
    }),
    text: Joi.string().trim().max(300).allow('').default('').messages({
      'string.max': 'Le détail ne peut pas dépasser 300 caractères.',
    }),
  }),
};

module.exports = moderationSchemas;
