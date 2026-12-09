import { Router } from 'express';
import { startQuiz, submitQuiz } from '../controllers/quizController.js';

const router = Router();

router.post('/:missionId/start', startQuiz);
router.post('/:missionId/submit', submitQuiz);

export default router;
