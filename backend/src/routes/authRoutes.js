import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { SignJWT } from 'jose';
import { fetchAll, parseJsonCol, pool } from '../config/db.js';
import {
  ALLOWED_ORIGIN,
  OAUTH_SCOPE,
  OPENEMR_CLIENT_ID,
  OPENEMR_CLIENT_SECRET,
  OPENEMR_INTERNAL_URL,
  OPENEMR_PUBLIC_URL,
  OPENEMR_SITE,
  PATIENT_JWT_ISSUER,
  PATIENT_JWT_SECRET,
} from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import {
  clearAuthCookies,
  formatDobPassword,
  hashPassword,
  pkceStateStore,
  setAuthCookies,
  verifyJwtAndResolve,
  verifyPassword,
} from '../services/authService.js';

const router = Router();

router.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'mariadb', auth: 'RS256-JWKS' });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
});

router.get('/auth/authorize', (_req, res) => {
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

router.get('/auth/callback', async (req, res) => {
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

router.post('/auth/login', async (req, res) => {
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
      req.auditActor = { username: String(username).trim(), role: 'STAFF' };
      req.auditAction = 'LOGIN_FAILED';
      return res.status(401).json({
        error: tokData.error_description || tokData.message || 'Invalid OpenEMR credentials',
      });
    }

    const verified = await verifyJwtAndResolve(tokData.access_token);
    req.auditActor = { username: verified.user.username, role: verified.user.role };
    req.auditAction = 'LOGIN';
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

router.post('/auth/reset-password', async (req, res) => {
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
    req.auditActor = { username: uname, role: uname === 'admin' ? 'ADMIN' : 'STAFF' };
    req.auditAction = 'PASSWORD_RESET';
    return res.json({ ok: true, message: 'Password updated successfully. You can now sign in with your new password.' });
  } catch (err) {
    return res.status(500).json({ error: `Reset failed: ${err instanceof Error ? err.message : String(err)}` });
  }
});

router.post('/patient-auth/login', async (req, res) => {
  try {
    const { userId, password } = req.body || {};
    const phone = String(userId || '').trim();
    if (!phone || !password) {
      return res.status(400).json({ error: 'Phone number (User ID) and password are required.' });
    }
    const [rows] = await pool.query('SELECT mrn, phone_number, dob, password_hash FROM eopd_patient_auth WHERE phone_number = ? LIMIT 1', [phone]);
    if (rows.length === 0) {
      req.auditActor = { username: phone, role: 'PATIENT' };
      req.auditAction = 'LOGIN_FAILED';
      return res.status(401).json({ error: 'No patient account found for this phone number.' });
    }
    const authRow = rows[0];
    if (!verifyPassword(String(password), authRow.password_hash)) {
      req.auditActor = { username: phone, role: 'PATIENT' };
      req.auditAction = 'LOGIN_FAILED';
      return res.status(401).json({ error: 'Invalid password.' });
    }
    const [pRows] = await pool.query('SELECT data FROM eopd_patients WHERE mrn = ? LIMIT 1', [authRow.mrn]);
    const pt = pRows.length > 0 ? parseJsonCol(pRows[0].data) : { name: 'Patient', mrn: authRow.mrn };
    req.auditActor = { username: authRow.phone_number, role: 'PATIENT' };
    req.auditAction = 'LOGIN';
    req.auditEntityId = authRow.mrn;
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

router.post('/patient-auth/reset-password', async (req, res) => {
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
    req.auditActor = { username: phone, role: 'PATIENT' };
    req.auditAction = 'PASSWORD_RESET';
    req.auditEntityId = rows[0].mrn;
    return res.json({ ok: true, message: 'Password updated successfully. You can now sign in with your new password.' });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.get('/auth/me', requireAuth, (req, res) => {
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

router.post('/auth/logout', async (req, res) => {
  try {
    const token = req.cookies?.eopd_jwt;
    if (token) {
      const verified = await verifyJwtAndResolve(token);
      req.auditActor = { username: verified.user.username, role: verified.user.role };
      req.auditAction = 'LOGOUT';
    }
  } catch {
    // ignore expired token on logout
  }
  clearAuthCookies(res);
  res.json({ ok: true });
});

export default router;
