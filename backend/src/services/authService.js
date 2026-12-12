import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { fetchAll, pool } from '../config/db.js';
import {
  COOKIE_SECURE,
  DEFAULT_ADMIN_PASSWORD,
  JWT_SECRET_KEY,
  PATIENT_JWT_ISSUER,
  STAFF_JWT_ISSUER,
} from '../config/env.js';

export function setAuthCookies(res, accessToken, expiresIn = 28800) {
  res.cookie('eopd_jwt', accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
    maxAge: expiresIn * 1000,
  });
}

export function clearAuthCookies(res) {
  const opts = {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
  };
  res.clearCookie('eopd_jwt', opts);
  res.clearCookie('eopd_refresh', opts);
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

export async function ensureDefaultAdminAuth() {
  const [rows] = await pool.query("SELECT username FROM eopd_staff_auth WHERE role = 'ADMIN' LIMIT 1");
  if (rows.length === 0) {
    await pool.query(
      'INSERT IGNORE INTO eopd_staff_auth (username, role, name, password_hash, active) VALUES (?, ?, ?, ?, 1)',
      ['admin', 'ADMIN', 'Clinic Admin', hashPassword(DEFAULT_ADMIN_PASSWORD)]
    );
  }
}

export async function signStaffJwt(user) {
  return new SignJWT({
    username: user.username,
    name: user.name,
    role: user.role,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuer(STAFF_JWT_ISSUER)
    .setSubject(user.username)
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(JWT_SECRET_KEY);
}

export async function verifyJwtAndResolve(token) {
  const { payload, protectedHeader } = await jwtVerify(token, JWT_SECRET_KEY, {
    issuer: [STAFF_JWT_ISSUER, PATIENT_JWT_ISSUER],
    clockTolerance: 60,
  });

  if (payload.iss === PATIENT_JWT_ISSUER) {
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

  const username = String(payload.username || payload.sub || '').toLowerCase();
  const staff = await fetchAll('eopd_staff');
  const matched = staff.find((s) => s.loginUsername && s.loginUsername.toLowerCase() === username);
  const role = matched?.role || String(payload.role || 'ADMIN');
  const name = matched?.name || String(payload.name || username);

  return {
    payload,
    protectedHeader,
    user: {
      userSub: username,
      username,
      phoneNumber: matched?.phoneNumber || username,
      name,
      role,
      staffId: matched?.id || '',
    },
  };
}

export async function provisionStaffAuthUser({ username, password, fullName, role }) {
  const uname = String(username || '').trim().toLowerCase();
  const pw = String(password || '');
  if (!uname || pw.length < 4) {
    throw new Error('Username and password (min 4 chars) are required');
  }
  await pool.query(
    'INSERT INTO eopd_staff_auth (username, role, name, password_hash, active) VALUES (?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE role = VALUES(role), name = VALUES(name), password_hash = VALUES(password_hash), active = 1',
    [uname, role || 'DOCTOR', String(fullName || uname).trim(), hashPassword(pw)]
  );
  return { username: uname };
}
