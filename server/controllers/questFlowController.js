import { defaultQuestFlowService } from '../services/questFlowService.js';
import {
  validateBattleAttackBody,
  validateBattleMcAnswerBody,
  validateBlanksCheckBody,
  validateBossAnswerBody,
  validateGuideProgressBody,
} from '../utils/questFlowValidation.js';

function sendError(res, status, code, message) {
  return res.status(status).json({
    success: false,
    error: { code, message },
  });
}

export function createQuestFlowController(service = defaultQuestFlowService) {
  return {
    async getPlay(req, res, next) {
      try {
        const result = await service.getPlayMission({
          userId: req.user.id,
          missionId: req.params.id,
        });
        if (result.error) return sendError(res, result.error.status, result.error.code, result.error.message);
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async postGuide(req, res, next) {
      try {
        const accessible = await service.resolveAccessibleMission(req.user.id, req.params.id);
        if (accessible.error) {
          return sendError(res, accessible.error.status, accessible.error.code, accessible.error.message);
        }
        const cardCount = Array.isArray(accessible.mission.lessonSections)
          ? accessible.mission.lessonSections.length
          : 0;
        const parsed = validateGuideProgressBody(req.body, cardCount);
        if (!parsed.valid) return sendError(res, 400, 'VALIDATION_ERROR', parsed.message);

        const result = await service.saveGuideProgress({
          userId: req.user.id,
          missionId: req.params.id,
          ...parsed.value,
        });
        if (result.error) return sendError(res, result.error.status, result.error.code, result.error.message);
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async postBlanksCheck(req, res, next) {
      try {
        const accessible = await service.resolveAccessibleMission(req.user.id, req.params.id);
        if (accessible.error) {
          return sendError(res, accessible.error.status, accessible.error.code, accessible.error.message);
        }
        const blankGroups = Array.isArray(accessible.mission.exercise?.blanks)
          ? accessible.mission.exercise.blanks
          : [];
        const parsed = validateBlanksCheckBody(req.body, blankGroups);
        if (!parsed.valid) return sendError(res, 400, 'VALIDATION_ERROR', parsed.message);

        const result = await service.checkBlanks({
          userId: req.user.id,
          missionId: req.params.id,
          answers: parsed.value.answers,
        });
        if (result.error) return sendError(res, result.error.status, result.error.code, result.error.message);
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async getGuideRecap(req, res, next) {
      try {
        const result = await service.getGuideRecap({
          userId: req.user.id,
          missionId: req.params.id,
        });
        if (result.error) return sendError(res, result.error.status, result.error.code, result.error.message);
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async postBattleStart(req, res, next) {
      try {
        const result = await service.startBattleSession({
          userId: req.user.id,
          missionId: req.params.id,
        });
        if (result.error) return sendError(res, result.error.status, result.error.code, result.error.message);
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async postBattleAttack(req, res, next) {
      try {
        const parsed = validateBattleAttackBody(req.body);
        if (!parsed.valid) return sendError(res, 400, 'VALIDATION_ERROR', parsed.message);

        const result = await service.recordBattleAttack({
          userId: req.user.id,
          missionId: req.params.id,
          ...parsed.value,
        });
        if (result.error) return sendError(res, result.error.status, result.error.code, result.error.message);
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async postBattleAnswer(req, res, next) {
      try {
        const parsed = validateBattleMcAnswerBody(req.body);
        if (!parsed.valid) return sendError(res, 400, 'VALIDATION_ERROR', parsed.message);

        const result = await service.submitBattleMcAnswer({
          userId: req.user.id,
          missionId: req.params.id,
          ...parsed.value,
        });
        if (result.error) return sendError(res, result.error.status, result.error.code, result.error.message);
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async postBossStart(req, res, next) {
      try {
        const result = await service.startBossSession({
          userId: req.user.id,
          missionId: req.params.id,
        });
        if (result.error) return sendError(res, result.error.status, result.error.code, result.error.message);
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async getBossPhase(req, res, next) {
      try {
        const result = await service.getBossPhase({
          userId: req.user.id,
          missionId: req.params.id,
        });
        if (result.error) return sendError(res, result.error.status, result.error.code, result.error.message);
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async postBossAnswer(req, res, next) {
      try {
        const parsed = validateBossAnswerBody(req.body);
        if (!parsed.valid) return sendError(res, 400, 'VALIDATION_ERROR', parsed.message);

        const result = await service.submitBossAnswer({
          userId: req.user.id,
          missionId: req.params.id,
          ...parsed.value,
        });
        if (result.error) return sendError(res, result.error.status, result.error.code, result.error.message);
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async postBossCombo(req, res, next) {
      try {
        const parsed = validateBattleAttackBody(req.body);
        if (!parsed.valid) return sendError(res, 400, 'VALIDATION_ERROR', parsed.message);

        const result = await service.submitBossCombo({
          userId: req.user.id,
          missionId: req.params.id,
          ...parsed.value,
        });
        if (result.error) return sendError(res, result.error.status, result.error.code, result.error.message);
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },
  };
}

export const defaultQuestFlowController = createQuestFlowController();
