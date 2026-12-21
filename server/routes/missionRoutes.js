import { Router } from 'express';
import { getMission } from '../controllers/missionController.js';
import { defaultQuestFlowController } from '../controllers/questFlowController.js';
import { createUserRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();
const questFlowLimiter = createUserRateLimiter({ windowMs: 60_000, maxRequests: 60 });

router.get('/:id', getMission);
router.get('/:id/play', questFlowLimiter, defaultQuestFlowController.getPlay);
router.post('/:id/guide', questFlowLimiter, defaultQuestFlowController.postGuide);
router.post('/:id/blanks/check', questFlowLimiter, defaultQuestFlowController.postBlanksCheck);
router.get('/:id/guide/recap', questFlowLimiter, defaultQuestFlowController.getGuideRecap);
router.post('/:id/battle/start', questFlowLimiter, defaultQuestFlowController.postBattleStart);
router.post('/:id/battle/attack', questFlowLimiter, defaultQuestFlowController.postBattleAttack);
router.post('/:id/battle/answer', questFlowLimiter, defaultQuestFlowController.postBattleAnswer);
router.post('/:id/boss/start', questFlowLimiter, defaultQuestFlowController.postBossStart);
router.get('/:id/boss/phase', questFlowLimiter, defaultQuestFlowController.getBossPhase);
router.post('/:id/boss/answer', questFlowLimiter, defaultQuestFlowController.postBossAnswer);
router.post('/:id/boss/combo', questFlowLimiter, defaultQuestFlowController.postBossCombo);

export default router;
