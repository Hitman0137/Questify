import { Router } from 'express';
import { getWorlds } from '../controllers/worldController.js';

const router = Router();

router.get('/', getWorlds);

export default router;
