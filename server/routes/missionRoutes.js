import { Router } from 'express';
import { getMission } from '../controllers/missionController.js';

const router = Router();

router.get('/:id', getMission);

export default router;
