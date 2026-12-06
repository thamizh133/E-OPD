import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify } from 'jose';
import { fetchAll, pool } from '../config/db.js';
import {
  COOKIE_SECURE,
  OPENEMR_CLIENT_ID,
  OPENEMR_CLIENT_SECRET,
  OPENEMR_INTERNAL_URL,
  OPENEMR_ISSUER,
  OPENEMR_JWKS_URL,
  OPENEMR_SITE,
  PATIENT_JWT_ISSUER,
  PATIENT_JWT_SECRET,
} from '../config/env.js';

const JWKS = createRemoteJWKSet(new URL(OPENEMR_JWKS_URL));
const userInfoCache = new Map();
export const pkceStateStore = new Map();

export function setAuthCookies(res, accessToken, refreshToken, expiresIn = 3600) {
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

export function clearAuthCookies(res) {
  res.clearCookie('eopd_jwt', { path: '/' });
  res.clearCookie('eopd_refresh', { path: '/' });
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  const [salt, hashHex] = String(stored || '').split(':');
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export function formatDobPassword(dobStr) {
  const clean = String(dobStr || '').trim();
  const iso = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[3]}${iso[2]}${iso[1]}`;
  return clean.replace(/[^0-9]/g, '');
}

export async function ensurePatientAuthRow(patient) {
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

export async function resolveUserIdentity(token, payload) {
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

  const staff = await fetchAll('eopd_staff');
  const matched = staff.find((s) => s.loginUsername && s.loginUsername.toLowerCase() === dbUsername);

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

export async function verifyJwtAndResolve(token) {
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

export async function tryRefreshToken(refreshToken) {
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

/**
 * Creates or updates an OpenEMR user in `users` + `users_secure` so they can sign in
 * via OpenEMR OAuth2 password grant.
 */
export async function provisionOpenEmrUser({ username, password, fullName, phone = '', email = '', isAuthorized = 1 }) {
  const uname = String(username || '').trim().toLowerCase();
  const pw = String(password || '');
  if (!uname || pw.length < 4) {
    throw new Error('Username and password (min 4 chars) are required');
  }

  const parts = String(fullName || uname).trim().split(/\s+/);
  const fname = parts[0] || uname;
  const lname = parts.slice(1).join(' ') || 'Staff';

  const rawHash = await bcrypt.hash(pw, 12);
  const phpHash = rawHash.replace(/^\$2[ab]\$/, '$2y$');

  const [existing] = await pool.query('SELECT id FROM users WHERE LOWER(username) = ? LIMIT 1', [uname]);
  let userId;

  if (existing.length > 0) {
    userId = existing[0].id;
    await pool.query(
      'UPDATE users SET fname = ?, lname = ?, phone = ?, email = ?, active = 1, authorized = ? WHERE id = ?',
      [fname, lname, phone, email, isAuthorized ? 1 : 0, userId]
    );
    await pool.query(
      'INSERT INTO users_secure (id, username, password, last_update_password) VALUES (?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE username = VALUES(username), password = VALUES(password), last_update_password = NOW()',
      [userId, uname, phpHash]
    );
  } else {
    const uuidBuf = crypto.randomBytes(16);
    uuidBuf[6] = (uuidBuf[6] & 0x0f) | 0x40;
    uuidBuf[8] = (uuidBuf[8] & 0x3f) | 0x80;
    const [ins] = await pool.query(
      "INSERT INTO users (uuid, username, fname, lname, phone, email, authorized, active, facility_id, cal_ui) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 3, 3)",
      [uuidBuf, uname, fname, lname, phone, email, isAuthorized ? 1 : 0]
    );
    userId = ins.insertId;
    await pool.query(
      'INSERT INTO users_secure (id, username, password, last_update_password) VALUES (?, ?, ?, NOW())',
      [userId, uname, phpHash]
    );
  }

  return { userId, username: uname, fname, lname };
}
