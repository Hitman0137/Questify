import { Router } from 'express';
import { getDbState } from '../config/db.js';

const router = Router();

router.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    db: getDbState(),
    timestamp: new Date().toISOString(),
  });
});

export default router;
