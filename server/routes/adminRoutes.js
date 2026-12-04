import { Router } from 'express';
import { requireRole } from '../middleware/requireRole.js';

const router = Router();

router.use(requireRole('admin'));

// TEMPORARY Day 5 route for verifying requireRole('admin') — remove on Day 27.
router.get('/ping', (req, res) => {
  return res.status(200).json({
    success: true,
    data: {
      message: 'Admin access verified',
    },
  });
});

export default router;
