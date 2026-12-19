import crypto from 'node:crypto';

export const PORT = Number(process.env.BACKEND_PORT || process.env.PORT || 4000);
export const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'http://localhost:5173';
export const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true';
export const SERVE_FRONTEND =
  process.env.SERVE_FRONTEND === 'true' ||
  (process.env.SERVE_FRONTEND !== 'false' && process.env.NODE_ENV === 'production');

const rawJwtSecret = process.env.JWT_SECRET || process.env.PATIENT_JWT_SECRET || '';
if (process.env.NODE_ENV === 'production' && rawJwtSecret.length < 32) {
  throw new Error('JWT_SECRET or PATIENT_JWT_SECRET env var (min 32 chars) is required in production');
}
export const JWT_SECRET_KEY = crypto.createSecretKey(
  Buffer.from(rawJwtSecret || 'eopd-portal-dev-secret-change-in-prod-32bytes', 'utf8')
);
export const PATIENT_JWT_SECRET = JWT_SECRET_KEY;
export const STAFF_JWT_ISSUER = 'eopd-staff-portal';
export const PATIENT_JWT_ISSUER = 'eopd-patient-portal';
export const DEV_JWT_ISSUER = 'eopd-dev-portal';

export const DEFAULT_ADMIN_PASSWORD = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
export const DEV_PORTAL_USERNAME = process.env.DEV_PORTAL_USERNAME || 'devadmin';
export const DEV_PORTAL_PASSWORD = process.env.DEV_PORTAL_PASSWORD || (process.env.NODE_ENV === 'production' ? '' : 'devadmin123');
if (process.env.NODE_ENV === 'production' && DEV_PORTAL_PASSWORD.length < 8) {
  throw new Error('DEV_PORTAL_PASSWORD env var (min 8 chars) is required in production');
}
