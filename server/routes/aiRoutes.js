import { Router } from 'express';
import { defaultAiBridgeController } from '../controllers/aiBridgeController.js';

export function createAiRoutes(controller = defaultAiBridgeController) {
  const router = Router();
  router.post('/adaptive-difficulty', controller.adaptiveDifficulty);
  router.post('/hint', controller.hint);
  router.post('/analyze-mistake', controller.analyzeMistake);
  router.get('/recommendations', controller.recommendations);
  return router;
}

export default createAiRoutes();
