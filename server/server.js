import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connectDB, sanitizeDbError } from './config/db.js';
import { getJwtConfig } from './config/jwt.js';
import { getMe } from './controllers/authController.js';
import { authenticate } from './middleware/authenticate.js';
import { createUserRateLimiter } from './middleware/rateLimitMiddleware.js';
import { requireRole } from './middleware/requireRole.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import worldRoutes from './routes/worldRoutes.js';
import missionRoutes from './routes/missionRoutes.js';
import quizRoutes from './routes/quizRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import meRoutes from './routes/meRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorMiddleware.js';

const PORT = Number(process.env.PORT) || 5000;
const RAW_CLIENT_URL = (process.env.CLIENT_URL || '').trim();
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('[Startup Error] Missing required environment variable: MONGODB_URI');
  process.exit(1);
}

if (process.env.NODE_ENV === 'production' && !RAW_CLIENT_URL) {
  console.error('[Startup Error] Missing required environment variable: CLIENT_URL');
  process.exit(1);
}

const CLIENT_URL = (RAW_CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');

try {
  getJwtConfig();
} catch (err) {
  console.error(`[Startup Error] ${err.message}`);
  process.exit(1);
}

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: CLIENT_URL,
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '1mb' }));

// Public routes (mounted before router-level authenticate)
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);

// Protected routes (router-level authenticate)
app.get('/api/auth/me', authenticate, getMe);
const aiRateLimiter = createUserRateLimiter({ windowMs: 60_000, maxRequests: 30 });
app.use('/api/worlds', authenticate, worldRoutes);
app.use('/api/missions', authenticate, missionRoutes);
app.use('/api/quizzes', authenticate, quizRoutes);
app.use('/api/ai', authenticate, aiRateLimiter, aiRoutes);
app.use('/api/me', authenticate, meRoutes);

// Admin routes (require admin role)
app.use('/api/admin', authenticate, requireRole('admin'), adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  try {
    await connectDB(MONGODB_URI);
    console.log('MongoDB Atlas connected');

    app.listen(PORT, () => {
      console.log(`Questify server listening on port ${PORT}`);
    });
  } catch (err) {
    console.error(`[Database Error] Failed to connect to MongoDB: ${sanitizeDbError(err)}`);
    process.exit(1);
  }
}

startServer();