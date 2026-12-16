import { defaultAiBridgeService } from '../services/aiBridgeService.js';
import {
  validateAdaptiveDifficultyBody,
  validateHintBody,
  validateMistakeBody,
  validateRecommendationsQuery,
} from '../utils/aiBridgeValidation.js';

function sendError(res, status, code, message) {
  return res.status(status).json({
    success: false,
    error: { code, message },
  });
}

export function createAiBridgeController(service = defaultAiBridgeService) {
  return {
    async adaptiveDifficulty(req, res, next) {
      try {
        const parsed = validateAdaptiveDifficultyBody(req.body);
        if (!parsed.valid) return sendError(res, 400, 'VALIDATION_ERROR', parsed.message);

        const result = await service.getAdaptiveDifficulty({
          userId: req.user.id,
          ...parsed.value,
        });
        if (result.error) {
          return sendError(res, result.error.status, result.error.code, result.error.message);
        }
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async hint(req, res, next) {
      try {
        const parsed = validateHintBody(req.body);
        if (!parsed.valid) return sendError(res, 400, 'VALIDATION_ERROR', parsed.message);

        const result = await service.getHint({
          userId: req.user.id,
          ...parsed.value,
        });
        if (result.error) {
          return sendError(res, result.error.status, result.error.code, result.error.message);
        }
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async analyzeMistake(req, res, next) {
      try {
        const parsed = validateMistakeBody(req.body);
        if (!parsed.valid) return sendError(res, 400, 'VALIDATION_ERROR', parsed.message);

        const result = await service.analyzeMistake({
          userId: req.user.id,
          ...parsed.value,
        });
        if (result.error) {
          return sendError(res, result.error.status, result.error.code, result.error.message);
        }
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },

    async recommendations(req, res, next) {
      try {
        const parsed = validateRecommendationsQuery(req.query);
        if (!parsed.valid) return sendError(res, 400, 'VALIDATION_ERROR', parsed.message);

        const result = await service.getRecommendations({
          userId: req.user.id,
          ...parsed.value,
        });
        return res.status(200).json({ success: true, data: result.data });
      } catch (err) {
        return next(err);
      }
    },
  };
}

export const defaultAiBridgeController = createAiBridgeController();
