'use strict';

const express    = require('express');
const router     = express.Router();
const auth       = require('../middleware/auth.middleware');
const validate   = require('../middleware/validate.middleware');
const moderation = require('../controllers/moderation.controller');
const { block, report } = require('../validators/moderation.validator');

router.use(auth);

router.get('/blocks',            moderation.getBlocks);
router.post('/blocks',           validate(block), moderation.block);
router.delete('/blocks/:userId', moderation.unblock);
router.post('/reports',          validate(report), moderation.report);

module.exports = router;
