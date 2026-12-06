import crypto from 'node:crypto';

export const PORT = Number(process.env.BACKEND_PORT || process.env.PORT || 4000);
export const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'http://localhost:5173';
export const OPENEMR_INTERNAL_URL = process.env.OPENEMR_INTERNAL_URL || 'http://memotrack-openemr-1';
export const OPENEMR_PUBLIC_URL = process.env.OPENEMR_PUBLIC_URL || 'http://localhost:8300';
export const OPENEMR_SITE = process.env.OPENEMR_SITE || 'default';
export const OPENEMR_ISSUER = process.env.OPENEMR_ISSUER || `${OPENEMR_PUBLIC_URL}/oauth2/${OPENEMR_SITE}`;
export const OPENEMR_JWKS_URL = `${OPENEMR_INTERNAL_URL}/oauth2/${OPENEMR_SITE}/jwk`;
export const OPENEMR_CLIENT_ID = process.env.OPENEMR_CLIENT_ID || '';
export const OPENEMR_CLIENT_SECRET = process.env.OPENEMR_CLIENT_SECRET || '';
export const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true';

const rawPatientSecret = process.env.PATIENT_JWT_SECRET || '';
if (process.env.NODE_ENV === 'production' && rawPatientSecret.length < 32) {
  throw new Error('PATIENT_JWT_SECRET env var (min 32 chars) is required in production');
}
export const PATIENT_JWT_SECRET = crypto.createSecretKey(
  Buffer.from(rawPatientSecret || 'eopd-patient-portal-dev-secret-change-in-prod-32bytes', 'utf8')
);
export const PATIENT_JWT_ISSUER = 'eopd-patient-portal';
export const DEV_JWT_ISSUER = 'eopd-dev-portal';

export const DEV_PORTAL_USERNAME = process.env.DEV_PORTAL_USERNAME || 'devadmin';
export const DEV_PORTAL_PASSWORD = process.env.DEV_PORTAL_PASSWORD || (process.env.NODE_ENV === 'production' ? '' : 'devadmin123');
if (process.env.NODE_ENV === 'production' && DEV_PORTAL_PASSWORD.length < 8) {
  throw new Error('DEV_PORTAL_PASSWORD env var (min 8 chars) is required in production');
}

export const OAUTH_SCOPE =
  'openid offline_access api:oemr user/patient.read user/patient.write user/encounter.read user/encounter.write user/vital.read user/vital.write user/facility.read user/facility.write';
