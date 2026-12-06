import crypto from 'node:crypto';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { SignJWT, createRemoteJWKSet, decodeProtectedHeader, jwtVerify } from 'jose';
import mysql from 'mysql2/promise';

const app = express();
app.set('trust proxy', 1);

const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'http://localhost:5173';
const OPENEMR_INTERNAL_URL = process.env.OPENEMR_INTERNAL_URL || 'http://memotrack-openemr-1';
const OPENEMR_PUBLIC_URL = process.env.OPENEMR_PUBLIC_URL || 'http://localhost:8300';
const OPENEMR_SITE = process.env.OPENEMR_SITE || 'default';
const OPENEMR_ISSUER = process.env.OPENEMR_ISSUER || `${OPENEMR_PUBLIC_URL}/oauth2/${OPENEMR_SITE}`;
const OPENEMR_JWKS_URL = `${OPENEMR_INTERNAL_URL}/oauth2/${OPENEMR_SITE}/jwk`;
const OPENEMR_CLIENT_ID = process.env.OPENEMR_CLIENT_ID || '';
const OPENEMR_CLIENT_SECRET = process.env.OPENEMR_CLIENT_SECRET || '';
const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true';
const rawPatientSecret = process.env.PATIENT_JWT_SECRET || '';
if (process.env.NODE_ENV === 'production' && rawPatientSecret.length < 32) {
  throw new Error('PATIENT_JWT_SECRET env var (min 32 chars) is required in production');
}
const PATIENT_JWT_SECRET = crypto.createSecretKey(
  Buffer.from(rawPatientSecret || 'eopd-patient-portal-dev-secret-change-in-prod-32bytes', 'utf8')
);
const PATIENT_JWT_ISSUER = 'eopd-patient-portal';

const OAUTH_SCOPE =
  'openid offline_access api:oemr user/patient.read user/patient.write user/encounter.read user/encounter.write user/vital.read user/vital.write user/facility.read user/facility.write';

app.use(helmet());
app.use(
  cors({
    origin: ALLOWED_ORIGIN,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));

app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    const who = req.auth?.user ? ` [${req.auth.user.username}:${req.auth.user.role}]` : '';
    console.log(`${new Date().toISOString()} "${req.method} ${req.originalUrl}" ${res.statusCode} ${ms}ms${who}`);
    if (
      res.statusCode < 400 &&
      ['POST', 'PUT', 'DELETE'].includes(req.method) &&
      req.auth?.user &&
      !req.originalUrl.startsWith('/eopd-api/auth/logout')
    ) {
      const entityId = String(req.body?.mrn || req.body?.saleId || req.body?.id || req.params?.id || '-');
      void pool
        .query(
          'INSERT INTO eopd_audit_logs (actor_username, actor_role, action, entity_type, entity_id, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
          [
            req.auth.user.username,
            req.auth.user.role,
            req.method,
            req.originalUrl.split('?')[0],
            entityId.slice(0, 128),
            String(req.ip || '').slice(0, 64),
          ]
        )
        .catch(() => {});
    }
  });
  next();
});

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

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'db',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'openemr',
  password: process.env.DB_PASSWORD || 'openemr',
  database: process.env.DB_NAME || 'openemr',
  waitForConnections: true,
  connectionLimit: 10,
});

const JWKS = createRemoteJWKSet(new URL(OPENEMR_JWKS_URL));
const userInfoCache = new Map();
const pkceStateStore = new Map();

const RBAC_MATRIX = {
  ADMIN: {
    clinic: 'CRUD',
    staff_profiles: 'CRUD',
    patient_profile: 'CRUD',
    patient_vitals: 'READ',
    patient_triage: 'READ',
    e_prescription: 'READ',
    lab_tests_catalog: 'CRUD',
    lab_report: 'READ',
    inventory: 'CRUD',
    billing: 'READ',
  },
  DOCTOR: {
    clinic: 'READ',
    staff_profiles: 'CRU',
    patient_profile: 'CRUD',
    patient_vitals: 'CRUD',
    patient_triage: 'CRUD',
    e_prescription: 'CRUD',
    lab_tests_catalog: 'CRUD',
    lab_report: 'READ',
    inventory: 'READ',
    billing: 'NONE',
  },
  NURSE: {
    clinic: 'READ',
    staff_profiles: 'READ',
    patient_profile: 'CRU',
    patient_vitals: 'CRU',
    patient_triage: 'CRU',
    e_prescription: 'READ',
    lab_tests_catalog: 'NONE',
    lab_report: 'READ',
    inventory: 'READ',
    billing: 'NONE',
  },
  LAB_TECH: {
    clinic: 'READ',
    staff_profiles: 'READ',
    patient_profile: 'READ',
    patient_vitals: 'NONE',
    patient_triage: 'NONE',
    e_prescription: 'READ',
    lab_tests_catalog: 'CRUD',
    lab_report: 'CRU',
    inventory: 'READ',
    billing: 'NONE',
  },
  PHARMACIST: {
    clinic: 'READ',
    staff_profiles: 'READ',
    patient_profile: 'READ',
    patient_vitals: 'NONE',
    patient_triage: 'NONE',
    e_prescription: 'READ',
    lab_tests_catalog: 'NONE',
    lab_report: 'NONE',
    inventory: 'CRU',
    billing: 'CRU',
  },
  PATIENT: {
    clinic: 'READ',
    staff_profiles: 'NONE',
    patient_profile: 'READ',
    patient_vitals: 'READ',
    patient_triage: 'NONE',
    e_prescription: 'READ',
    lab_tests_catalog: 'NONE',
    lab_report: 'READ',
    inventory: 'NONE',
    billing: 'READ',
  },
};

function hasAccess(role, resource, action) {
  const perm = RBAC_MATRIX[role]?.[resource] || 'NONE';
  if (perm === 'NONE') return false;
  if (action === 'read') return true;
  if (action === 'create' || action === 'update') return perm === 'CRU' || perm === 'CRUD';
  if (action === 'delete') return perm === 'CRUD';
  return false;
}

function parseJsonCol(val) {
  if (typeof val === 'string') return JSON.parse(val);
  return val;
}

async function fetchAll(table, orderBy = 'updated_at ASC') {
  const [rows] = await pool.query(`SELECT data FROM ${table} ORDER BY ${orderBy}`);
  return rows.map((r) => parseJsonCol(r.data));
}

async function fetchBootstrap() {
  const [clinics, staff, patients, visits, inventory, labCatalog, prescriptions, labReports, bills, alerts] =
    await Promise.all([
      fetchAll('eopd_clinics'),
      fetchAll('eopd_staff'),
      fetchAll('eopd_patients'),
      fetchAll('eopd_visits'),
      fetchAll('eopd_inventory'),
      fetchAll('eopd_lab_catalog'),
      fetchAll('eopd_prescriptions'),
      fetchAll('eopd_lab_reports'),
      fetchAll('eopd_bills'),
      fetchAll('eopd_alerts', 'updated_at DESC'),
    ]);

  return {
    clinic: clinics[0] || null,
    staff,
    patients,
    visits,
    inventory,
    labCatalog,
    prescriptions,
    labReports,
    bills,
    alerts,
  };
}

function setAuthCookies(res, accessToken, refreshToken, expiresIn = 3600) {
  const baseOpts = {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
  };
  res.cookie('eopd_jwt', accessToken, { ...baseOpts, maxAge: expiresIn * 1000 });
  if (refreshToken) {
    res.cookie('eopd_refresh', refreshToken, { ...baseOpts, maxAge: 7 * 24 * 3600 * 1000 });
  }
}

function clearAuthCookies(res) {
  res.clearCookie('eopd_jwt', { path: '/' });
  res.clearCookie('eopd_refresh', { path: '/' });
}

async function resolveUserIdentity(token, payload) {
  const sub = String(payload.sub || '').toLowerCase();
  const cached = userInfoCache.get(sub);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }

  let dbUsername = '';
  let dbFullName = '';
  if (sub) {
    const [uRows] = await pool.query(
      "SELECT username, fname, lname FROM users WHERE LOWER(INSERT(INSERT(INSERT(INSERT(HEX(uuid), 9, 0, '-'), 14, 0, '-'), 19, 0, '-'), 24, 0, '-')) = ? LIMIT 1",
      [sub]
    );
    if (uRows.length > 0) {
      dbUsername = String(uRows[0].username || '').toLowerCase();
      dbFullName = `${uRows[0].fname || ''} ${uRows[0].lname || ''}`.trim();
    }
  }

  if (!dbUsername) {
    try {
      const uiRes = await fetch(`${OPENEMR_INTERNAL_URL}/oauth2/${OPENEMR_SITE}/userinfo`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (uiRes.ok) {
        const info = await uiRes.json();
        dbUsername = String(info?.preferred_username || info?.username || '').toLowerCase();
        dbFullName = String(info?.name || dbFullName || '');
      }
    } catch {
      // ignore
    }
  }

  // Map OpenEMR username to E-OPD role from MariaDB eopd_staff
  const staff = await fetchAll('eopd_staff');
  const matched = staff.find(
    (s) => s.loginUsername && s.loginUsername.toLowerCase() === dbUsername
  );

  let user;
  if (matched) {
    user = {
      userSub: sub,
      username: matched.loginUsername,
      name: matched.name,
      role: matched.role,
    };
  } else if (dbUsername === 'admin') {
    user = {
      userSub: sub,
      username: 'admin',
      name: dbFullName || 'Clinic Admin',
      role: 'ADMIN',
    };
  } else {
    throw new Error(`OpenEMR user "${dbUsername || sub}" has no assigned E-OPD role`);
  }

  userInfoCache.set(sub, { user, expiresAt: Date.now() + 5 * 60 * 1000 });
  return user;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const [salt, hashHex] = String(stored || '').split(':');
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function formatDobPassword(dobStr) {
  const clean = String(dobStr || '').trim();
  const iso = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[3]}${iso[2]}${iso[1]}`;
  return clean.replace(/[^0-9]/g, '');
}

async function ensurePatientAuthRow(patient) {
  if (!patient?.mrn || !patient?.phoneNumber) return;
  const phone = String(patient.phoneNumber).trim();
  const dob =
    String(patient.dob || '').trim() ||
    `${Math.max(1900, new Date().getFullYear() - Number(patient.age || 30))}-01-01`;
  const defaultPass = formatDobPassword(dob);
  const [existing] = await pool.query('SELECT mrn FROM eopd_patient_auth WHERE mrn = ?', [patient.mrn]);
  if (existing.length === 0) {
    await pool.query(
      'INSERT IGNORE INTO eopd_patient_auth (mrn, phone_number, dob, password_hash) VALUES (?, ?, ?, ?)',
      [patient.mrn, phone, dob, hashPassword(defaultPass)]
    );
  }
}

async function verifyJwtAndResolve(token) {
  const header = decodeProtectedHeader(token);
  if (header.alg === 'HS256') {
    const { payload, protectedHeader } = await jwtVerify(token, PATIENT_JWT_SECRET, {
      issuer: PATIENT_JWT_ISSUER,
      clockTolerance: 60,
    });
    return {
      payload,
      protectedHeader,
      user: {
        userSub: String(payload.sub || ''),
        username: String(payload.phone || ''),
        name: String(payload.name || 'Patient'),
        role: 'PATIENT',
        patientMrn: String(payload.mrn || ''),
      },
    };
  }
  const { payload, protectedHeader } = await jwtVerify(token, JWKS, {
    issuer: OPENEMR_ISSUER,
    clockTolerance: 60,
  });
  const user = await resolveUserIdentity(token, payload);
  return { payload, protectedHeader, user };
}

async function tryRefreshToken(refreshToken) {
  if (!refreshToken || !OPENEMR_CLIENT_ID) return null;
  const body = new URLSearchParams();
  body.set('grant_type', 'refresh_token');
  body.set('client_id', OPENEMR_CLIENT_ID);
  if (OPENEMR_CLIENT_SECRET) body.set('client_secret', OPENEMR_CLIENT_SECRET);
  body.set('refresh_token', refreshToken);

  const res = await fetch(`${OPENEMR_INTERNAL_URL}/oauth2/${OPENEMR_SITE}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.access_token ? data : null;
}

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    let token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : req.cookies?.eopd_jwt;

    if (!token && req.cookies?.eopd_refresh) {
      const refreshed = await tryRefreshToken(req.cookies.eopd_refresh);
      if (refreshed) {
        token = refreshed.access_token;
        setAuthCookies(res, refreshed.access_token, refreshed.refresh_token || req.cookies.eopd_refresh, refreshed.expires_in || 3600);
      }
    }

    if (!token) {
      return res.status(401).json({ error: 'Authentication required (missing RS256 JWT)' });
    }

    const verified = await verifyJwtAndResolve(token);
    req.auth = verified;
    return next();
  } catch (err) {
    // Attempt one refresh if cookie JWT expired
    if (req.cookies?.eopd_refresh) {
      try {
        const refreshed = await tryRefreshToken(req.cookies.eopd_refresh);
        if (refreshed) {
          setAuthCookies(res, refreshed.access_token, refreshed.refresh_token || req.cookies.eopd_refresh, refreshed.expires_in || 3600);
          req.auth = await verifyJwtAndResolve(refreshed.access_token);
          return next();
        }
      } catch {
        // fall through to 401
      }
    }
    return res.status(401).json({ error: `Invalid or expired JWT: ${err instanceof Error ? err.message : String(err)}` });
  }
}

function requirePerm(resource, action) {
  return (req, res, next) => {
    const role = req.auth?.user?.role;
    if (!role || !hasAccess(role, resource, action)) {
      return res.status(403).json({ error: `Forbidden: role ${role || 'NONE'} lacks ${action} on ${resource}` });
    }
    return next();
  };
}

// --- Public Health & Auth Endpoints ---

app.get('/eopd-api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'mariadb', auth: 'RS256-JWKS' });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
});

app.get('/eopd-api/auth/authorize', (req, res) => {
  if (!OPENEMR_CLIENT_ID) {
    return res.status(500).json({ error: 'OPENEMR_CLIENT_ID is not configured on backend' });
  }
  const state = crypto.randomBytes(16).toString('hex');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  pkceStateStore.set(state, { codeVerifier, expiresAt: Date.now() + 10 * 60 * 1000 });

  const redirectUri = `${ALLOWED_ORIGIN}/eopd-api/auth/callback`;
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: OPENEMR_CLIENT_ID,
    redirect_uri: redirectUri,
    scope: OAUTH_SCOPE,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });
  return res.redirect(`${OPENEMR_PUBLIC_URL}/oauth2/${OPENEMR_SITE}/authorize?${params.toString()}`);
});

app.get('/eopd-api/auth/callback', async (req, res) => {
  try {
    const code = String(req.query.code || '');
    const state = String(req.query.state || '');
    const saved = pkceStateStore.get(state);
    pkceStateStore.delete(state);
    if (!code || !saved || saved.expiresAt < Date.now()) {
      return res.status(400).send('Invalid or expired OAuth2 state/code');
    }

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: OPENEMR_CLIENT_ID,
      client_secret: OPENEMR_CLIENT_SECRET,
      redirect_uri: `${ALLOWED_ORIGIN}/eopd-api/auth/callback`,
      code,
      code_verifier: saved.codeVerifier,
    });
    const tokRes = await fetch(`${OPENEMR_INTERNAL_URL}/oauth2/${OPENEMR_SITE}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const tokData = await tokRes.json();
    if (!tokRes.ok || !tokData.access_token) {
      return res.status(401).send(tokData.error_description || 'Token exchange failed');
    }

    await verifyJwtAndResolve(tokData.access_token);
    setAuthCookies(res, tokData.access_token, tokData.refresh_token, tokData.expires_in || 3600);
    return res.redirect(`${ALLOWED_ORIGIN}/`);
  } catch (err) {
    return res.status(500).send(`OIDC callback error: ${err instanceof Error ? err.message : String(err)}`);
  }
});

app.post('/eopd-api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    if (!OPENEMR_CLIENT_ID) {
      return res.status(500).json({ error: 'OPENEMR_CLIENT_ID is not configured on backend' });
    }

    const body = new URLSearchParams({
      grant_type: 'password',
      client_id: OPENEMR_CLIENT_ID,
      client_secret: OPENEMR_CLIENT_SECRET,
      username: String(username).trim(),
      password: String(password),
      user_role: 'users',
      scope: OAUTH_SCOPE,
    });

    const tokRes = await fetch(`${OPENEMR_INTERNAL_URL}/oauth2/${OPENEMR_SITE}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const tokData = await tokRes.json();
    if (!tokRes.ok || !tokData.access_token) {
      return res.status(401).json({
        error: tokData.error_description || tokData.message || 'Invalid OpenEMR credentials',
      });
    }

    const verified = await verifyJwtAndResolve(tokData.access_token);
    setAuthCookies(res, tokData.access_token, tokData.refresh_token, tokData.expires_in || 3600);
    return res.json({
      user: verified.user,
      jwt: {
        alg: verified.protectedHeader.alg,
        iss: verified.payload.iss,
        sub: verified.payload.sub,
        exp: verified.payload.exp,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: `Login error: ${err instanceof Error ? err.message : String(err)}` });
  }
});

app.post('/eopd-api/auth/reset-password', async (req, res) => {
  try {
    const { username, phoneNumber, newPassword } = req.body || {};
    const uname = String(username || '').trim().toLowerCase();
    const phone = String(phoneNumber || '').replace(/[^0-9]/g, '');
    const nextPw = String(newPassword || '');

    if (!uname || !phone || nextPw.length < 4) {
      return res.status(400).json({ error: 'Username, registered phone number, and new password (min 4 chars) are required.' });
    }

    let verified = false;
    if (uname === 'admin') {
      const clinics = await fetchAll('eopd_clinics');
      const clinicPhone = String(clinics[0]?.contactNumber || '').replace(/[^0-9]/g, '');
      verified = Boolean(clinicPhone && (clinicPhone === phone || clinicPhone.endsWith(phone) || phone.endsWith(clinicPhone)));
    } else {
      const staff = await fetchAll('eopd_staff');
      const member = staff.find((s) => s.loginUsername && s.loginUsername.toLowerCase() === uname);
      if (member) {
        const memberPhone = String(member.phoneNumber || '').replace(/[^0-9]/g, '');
        verified = Boolean(memberPhone && (memberPhone === phone || memberPhone.endsWith(phone) || phone.endsWith(memberPhone)));
      }
    }

    if (!verified) {
      return res.status(401).json({ error: 'Username and registered phone number do not match our records.' });
    }

    const [uRows] = await pool.query('SELECT id FROM users WHERE LOWER(username) = ? AND active = 1 LIMIT 1', [uname]);
    if (uRows.length === 0) {
      return res.status(404).json({ error: 'Active login account not found for this username.' });
    }

    const rawHash = await bcrypt.hash(nextPw, 12);
    const phpHash = rawHash.replace(/^\$2[ab]\$/, '$2y$');
    await pool.query('UPDATE users_secure SET password = ?, last_update_password = NOW() WHERE id = ?', [phpHash, uRows[0].id]);
    return res.json({ ok: true, message: 'Password updated successfully. You can now sign in with your new password.' });
  } catch (err) {
    return res.status(500).json({ error: `Reset failed: ${err instanceof Error ? err.message : String(err)}` });
  }
});

app.post('/eopd-api/patient-auth/login', async (req, res) => {
  try {
    const { userId, password } = req.body || {};
    const phone = String(userId || '').trim();
    if (!phone || !password) {
      return res.status(400).json({ error: 'Phone number (User ID) and password are required.' });
    }
    const [rows] = await pool.query('SELECT mrn, phone_number, dob, password_hash FROM eopd_patient_auth WHERE phone_number = ? LIMIT 1', [phone]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'No patient account found for this phone number.' });
    }
    const authRow = rows[0];
    if (!verifyPassword(String(password), authRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid password.' });
    }
    const [pRows] = await pool.query('SELECT data FROM eopd_patients WHERE mrn = ? LIMIT 1', [authRow.mrn]);
    const pt = pRows.length > 0 ? parseJsonCol(pRows[0].data) : { name: 'Patient', mrn: authRow.mrn };
    const token = await new SignJWT({
      mrn: authRow.mrn,
      phone: authRow.phone_number,
      name: pt.name || 'Patient',
      role: 'PATIENT',
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer(PATIENT_JWT_ISSUER)
      .setSubject(authRow.mrn)
      .setIssuedAt()
      .setExpirationTime('2h')
      .sign(PATIENT_JWT_SECRET);

    res.clearCookie('eopd_refresh', { path: '/' });
    setAuthCookies(res, token, null, 7200);
    return res.json({
      user: {
        userSub: authRow.mrn,
        username: authRow.phone_number,
        name: pt.name || 'Patient',
        role: 'PATIENT',
        patientMrn: authRow.mrn,
      },
      jwt: { alg: 'HS256', iss: PATIENT_JWT_ISSUER, sub: authRow.mrn },
    });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/patient-auth/reset-password', async (req, res) => {
  try {
    const { phoneNumber, dob, newPassword } = req.body || {};
    const phone = String(phoneNumber || '').trim();
    const dobStr = String(dob || '').trim();
    const nextPw = String(newPassword || '');
    if (!phone || !dobStr || nextPw.length < 4) {
      return res.status(400).json({ error: 'Phone number, Date of Birth (DOB), and new password (min 4 chars) are required.' });
    }
    const [rows] = await pool.query('SELECT mrn, dob FROM eopd_patient_auth WHERE phone_number = ? LIMIT 1', [phone]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'No patient found with this phone number.' });
    }
    if (formatDobPassword(rows[0].dob) !== formatDobPassword(dobStr)) {
      return res.status(401).json({ error: 'Phone number and Date of Birth do not match our records.' });
    }
    await pool.query('UPDATE eopd_patient_auth SET password_hash = ? WHERE mrn = ?', [hashPassword(nextPw), rows[0].mrn]);
    return res.json({ ok: true, message: 'Password updated successfully. You can now sign in with your new password.' });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

app.get('/eopd-api/auth/me', requireAuth, (req, res) => {
  res.json({
    user: req.auth.user,
    jwt: {
      alg: req.auth.protectedHeader.alg,
      iss: req.auth.payload.iss,
      sub: req.auth.payload.sub,
      exp: req.auth.payload.exp,
    },
  });
});

app.post('/eopd-api/auth/logout', (_req, res) => {
  clearAuthCookies(res);
  res.json({ ok: true });
});

// --- Public Onboarding Registration (unverified pending admin approval) ---
app.post('/eopd-api/public/register-staff', async (req, res) => {
  try {
    const m = req.body;
    const sanitized = {
      ...m,
      verified: false,
      credentialsCreated: false,
      credentialsShared: false,
      consentSigned: false,
    };
    await pool.query(
      'INSERT INTO eopd_staff (id, role, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE role = VALUES(role), data = VALUES(data)',
      [sanitized.id, sanitized.role, JSON.stringify(sanitized)]
    );
    res.json({ ok: true, id: sanitized.id });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// --- Protected Data Endpoints (RS256 JWT + Server-Side RBAC) ---

app.get('/eopd-api/bootstrap', requireAuth, async (req, res) => {
  try {
    const data = await fetchBootstrap();
    if (req.auth?.user?.role === 'PATIENT') {
      const mrn = req.auth.user.patientMrn;
      return res.json({
        clinic: data.clinic,
        staff: [],
        patients: data.patients.filter((p) => p.mrn === mrn),
        visits: data.visits.filter((v) => v.patientMrn === mrn),
        inventory: [],
        labCatalog: data.labCatalog,
        prescriptions: data.prescriptions.filter((p) => p.patientMrn === mrn),
        labReports: data.labReports.filter((r) => r.patientMrn === mrn),
        bills: data.bills.filter((b) => b.patientMrn === mrn),
        alerts: [],
      });
    }
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

app.put('/eopd-api/clinic', requireAuth, requirePerm('clinic', 'update'), async (req, res) => {
  try {
    const clinic = req.body;
    await pool.query(
      'INSERT INTO eopd_clinics (id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)',
      [clinic.id || 'CLINIC-1', JSON.stringify(clinic)]
    );
    const clinics = await fetchAll('eopd_clinics');
    res.json({ clinic: clinics[0] || null });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/staff', requireAuth, requirePerm('staff_profiles', 'update'), async (req, res) => {
  try {
    const m = req.body;
    await pool.query(
      'INSERT INTO eopd_staff (id, role, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE role = VALUES(role), data = VALUES(data)',
      [m.id, m.role, JSON.stringify(m)]
    );
    res.json({ staff: await fetchAll('eopd_staff') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/patients', requireAuth, requirePerm('patient_profile', 'create'), async (req, res) => {
  try {
    const p = req.body;
    await pool.query(
      'INSERT INTO eopd_patients (mrn, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)',
      [p.mrn, JSON.stringify(p)]
    );
    await ensurePatientAuthRow(p);
    res.json({ patients: await fetchAll('eopd_patients') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/patients/bulk', requireAuth, requirePerm('patient_profile', 'create'), async (req, res) => {
  try {
    const list = Array.isArray(req.body) ? req.body : [];
    for (const p of list) {
      await pool.query(
        'INSERT INTO eopd_patients (mrn, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)',
        [p.mrn, JSON.stringify(p)]
      );
      await ensurePatientAuthRow(p);
    }
    res.json({ patients: await fetchAll('eopd_patients') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/visits', requireAuth, (req, res, next) => {
  const role = req.auth?.user?.role;
  const v = req.body;
  if (hasAccess(role, 'patient_vitals', 'create') || (role === 'PHARMACIST' && v?.stage === 'Completed')) {
    return next();
  }
  return res.status(403).json({ error: `Forbidden: role ${role || 'NONE'} cannot update visit` });
}, async (req, res) => {
  try {
    const v = req.body;
    await pool.query(
      'INSERT INTO eopd_visits (id, patient_mrn, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE patient_mrn = VALUES(patient_mrn), data = VALUES(data)',
      [v.id, v.patientMrn, JSON.stringify(v)]
    );
    res.json({ visits: await fetchAll('eopd_visits') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/visits/bulk', requireAuth, requirePerm('patient_vitals', 'create'), async (req, res) => {
  try {
    const list = Array.isArray(req.body) ? req.body : [];
    for (const v of list) {
      await pool.query(
        'INSERT INTO eopd_visits (id, patient_mrn, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE patient_mrn = VALUES(patient_mrn), data = VALUES(data)',
        [v.id, v.patientMrn, JSON.stringify(v)]
      );
    }
    res.json({ visits: await fetchAll('eopd_visits') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/inventory', requireAuth, requirePerm('inventory', 'create'), async (req, res) => {
  try {
    const item = req.body;
    await pool.query(
      'INSERT INTO eopd_inventory (id, category, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE category = VALUES(category), data = VALUES(data)',
      [item.id, item.category, JSON.stringify(item)]
    );
    res.json({ inventory: await fetchAll('eopd_inventory') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/inventory/bulk', requireAuth, requirePerm('inventory', 'create'), async (req, res) => {
  try {
    const list = Array.isArray(req.body) ? req.body : [];
    for (const item of list) {
      await pool.query(
        'INSERT INTO eopd_inventory (id, category, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE category = VALUES(category), data = VALUES(data)',
        [item.id, item.category, JSON.stringify(item)]
      );
    }
    res.json({ inventory: await fetchAll('eopd_inventory') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.delete('/eopd-api/inventory/:id', requireAuth, requirePerm('inventory', 'delete'), async (req, res) => {
  try {
    await pool.query('DELETE FROM eopd_inventory WHERE id = ?', [req.params.id]);
    res.json({ inventory: await fetchAll('eopd_inventory') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/lab-catalog', requireAuth, requirePerm('lab_tests_catalog', 'create'), async (req, res) => {
  try {
    const item = req.body;
    await pool.query(
      'INSERT INTO eopd_lab_catalog (id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)',
      [item.id, JSON.stringify(item)]
    );
    res.json({ labCatalog: await fetchAll('eopd_lab_catalog') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.delete('/eopd-api/lab-catalog/:id', requireAuth, requirePerm('lab_tests_catalog', 'delete'), async (req, res) => {
  try {
    await pool.query('DELETE FROM eopd_lab_catalog WHERE id = ?', [req.params.id]);
    res.json({ labCatalog: await fetchAll('eopd_lab_catalog') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/prescriptions', requireAuth, requirePerm('e_prescription', 'create'), async (req, res) => {
  try {
    const rx = req.body;
    await pool.query(
      'INSERT INTO eopd_prescriptions (id, visit_id, patient_mrn, data) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE visit_id = VALUES(visit_id), patient_mrn = VALUES(patient_mrn), data = VALUES(data)',
      [rx.id, rx.visitId, rx.patientMrn, JSON.stringify(rx)]
    );
    res.json({ prescriptions: await fetchAll('eopd_prescriptions') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.delete('/eopd-api/prescriptions/:id', requireAuth, requirePerm('e_prescription', 'delete'), async (req, res) => {
  try {
    await pool.query('DELETE FROM eopd_prescriptions WHERE id = ?', [req.params.id]);
    res.json({ prescriptions: await fetchAll('eopd_prescriptions') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/lab-reports', requireAuth, (req, res, next) => {
  const role = req.auth?.user?.role;
  const rep = req.body;
  if (hasAccess(role, 'lab_report', 'create') || (role === 'DOCTOR' && rep?.status === 'Requested')) {
    return next();
  }
  return res.status(403).json({ error: `Forbidden: role ${role || 'NONE'} cannot write lab_report` });
}, async (req, res) => {
  try {
    const rep = req.body;
    await pool.query(
      'INSERT INTO eopd_lab_reports (id, prescription_id, patient_mrn, data) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE prescription_id = VALUES(prescription_id), patient_mrn = VALUES(patient_mrn), data = VALUES(data)',
      [rep.id, rep.prescriptionId, rep.patientMrn, JSON.stringify(rep)]
    );
    res.json({ labReports: await fetchAll('eopd_lab_reports') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/bills', requireAuth, requirePerm('billing', 'create'), async (req, res) => {
  try {
    const bill = req.body;
    await pool.query(
      'INSERT INTO eopd_bills (sale_id, bill_type, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE bill_type = VALUES(bill_type), data = VALUES(data)',
      [bill.saleId, bill.billType, JSON.stringify(bill)]
    );
    res.json({ bills: await fetchAll('eopd_bills') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/alerts', requireAuth, async (req, res) => {
  try {
    const a = req.body;
    await pool.query(
      'INSERT INTO eopd_alerts (id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)',
      [a.id, JSON.stringify(a)]
    );
    res.json({ alerts: await fetchAll('eopd_alerts', 'updated_at DESC') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.get('/eopd-api/audit-logs', requireAuth, (req, res) => {
  if (req.auth?.user?.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Forbidden: ADMIN role required to view audit logs' });
  }
  return pool
    .query('SELECT id, actor_username, actor_role, action, entity_type, entity_id, ip_address, created_at FROM eopd_audit_logs ORDER BY id DESC LIMIT 200')
    .then(([rows]) => res.json({ auditLogs: rows }))
    .catch((err) => res.status(500).json({ error: String(err) }));
});

app.post('/eopd-api/alerts/:id/ack', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT data FROM eopd_alerts WHERE id = ?', [req.params.id]);
    if (rows.length > 0) {
      const alert = parseJsonCol(rows[0].data);
      alert.acknowledged = true;
      await pool.query('UPDATE eopd_alerts SET data = ? WHERE id = ?', [JSON.stringify(alert), req.params.id]);
    }
    res.json({ alerts: await fetchAll('eopd_alerts', 'updated_at DESC') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

async function initSchema() {
  const sql = fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
  const statements = sql
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
  for (let attempt = 1; attempt <= 15; attempt++) {
    try {
      for (const stmt of statements) {
        await pool.query(stmt);
      }
      const existingPatients = await fetchAll('eopd_patients');
      for (const p of existingPatients) {
        await ensurePatientAuthRow(p);
      }
      console.log('E-OPD MariaDB schema verified');
      return;
    } catch (err) {
      console.warn(`DB schema init attempt ${attempt}/15 waiting...`, err instanceof Error ? err.message : err);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  throw new Error('Could not initialize MariaDB schema');
}

const port = Number(process.env.PORT || 4000);
initSchema()
  .then(() => {
    app.listen(port, () => {
      console.log(`E-OPD RS256-JWT DB API listening on port ${port}`);
    });
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
