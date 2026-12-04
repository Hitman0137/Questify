import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connectDB, sanitizeDbError } from './config/db.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorMiddleware.js';

const PORT = Number(process.env.PORT) || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('[Startup Error] Missing required environment variable: MONGODB_URI');
  process.exit(1);
}

const app = express();

app.use(helmet());
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json({ limit: '1mb' }));

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);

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
