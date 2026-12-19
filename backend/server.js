import './src/config/loadLocalEnv.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { fetchAll, initSchema } from './src/config/db.js';
import { ALLOWED_ORIGIN, PORT, SERVE_FRONTEND } from './src/config/env.js';
import { auditAndLogMiddleware } from './src/middleware/auth.js';
import authRoutes from './src/routes/authRoutes.js';
import devRoutes from './src/routes/devRoutes.js';
import eopdRoutes from './src/routes/eopdRoutes.js';
import { ensureDefaultAdminAuth, ensurePatientAuthRow } from './src/services/authService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, 'public');
const frontendDistDir = path.resolve(__dirname, '../frontend/dist');

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({ origin: ALLOWED_ORIGIN, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(auditAndLogMiddleware);

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again in a minute.' },
});
app.use('/eopd-api/auth/login', authLimiter);
app.use('/eopd-api/auth/reset-password', authLimiter);
app.use('/eopd-api/patient-auth', authLimiter);
app.use('/eopd-api/public', authLimiter);
app.use('/eopd-api/dev/login', authLimiter);

app.use('/dev-assets', express.static(publicDir));
app.get('/dev', (_req, res) => {
  res.sendFile(path.join(publicDir, 'dev.html'));
});

app.use('/eopd-api/dev', devRoutes);
app.use('/eopd-api', authRoutes);
app.use('/eopd-api', eopdRoutes);

if (SERVE_FRONTEND && fs.existsSync(frontendDistDir)) {
  app.use(express.static(frontendDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/eopd-api') || req.path === '/dev' || req.path.startsWith('/dev-assets')) {
      return next();
    }
    return res.sendFile(path.join(frontendDistDir, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  const status = err?.status || err?.statusCode || 500;
  res.status(status).json({ error: err?.message || 'Server error' });
});

initSchema(async () => {
  await ensureDefaultAdminAuth();
  const existingPatients = await fetchAll('eopd_patients');
  for (const p of existingPatients) {
    await ensurePatientAuthRow(p);
  }
})
  .then(() => {
    app.listen(PORT, () => {
      console.log(`E-OPD HS256-JWT DB API listening on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
