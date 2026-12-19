import { Router } from 'express';
import { SignJWT } from 'jose';
import { fetchAll, parseJsonCol, pool } from '../config/db.js';
import { JWT_SECRET_KEY, PATIENT_JWT_ISSUER } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import {
  clearAuthCookies,
  formatDobPassword,
  hashPassword,
  setAuthCookies,
  signStaffJwt,
  verifyJwtAndResolve,
  verifyPassword,
} from '../services/authService.js';

const router = Router();

router.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'mariadb', auth: 'HS256-JWT' });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
});

function normalizePhone(val) {
  return String(val || '').replace(/[^0-9]/g, '');
}

function phonesMatch(a, b) {
  const pa = normalizePhone(a);
  const pb = normalizePhone(b);
  if (!pa || !pb) return false;
  if (pa === pb) return true;
  if (pa.length >= 10 && pb.length >= 10) {
    return pa.slice(-10) === pb.slice(-10);
  }
  return false;
}

router.post('/auth/login', async (req, res) => {
  try {
    const { phoneNumber, username, password } = req.body || {};
    const rawLogin = String(phoneNumber || username || '').trim();
    const phone = normalizePhone(rawLogin);
    const unameFallback = rawLogin.toLowerCase();
    if ((!phone && !unameFallback) || !password) {
      return res.status(400).json({ error: 'Phone number and password are required' });
    }

    let rows = [];
    if (phone.length >= 7) {
      const [directRows] = await pool.query(
        'SELECT username, role, name, password_hash, active FROM eopd_staff_auth WHERE username = ? LIMIT 1',
        [phone]
      );
      rows = directRows;
    }

    const staff = await fetchAll('eopd_staff');
    let matched = staff.find(
      (s) =>
        (phone.length >= 7 && phonesMatch(s.phoneNumber, phone)) ||
        (s.loginUsername && s.loginUsername.toLowerCase() === (phone || unameFallback))
    );

    if (rows.length === 0 && matched?.loginUsername) {
      const [staffRows] = await pool.query(
        'SELECT username, role, name, password_hash, active FROM eopd_staff_auth WHERE LOWER(username) = ? LIMIT 1',
        [String(matched.loginUsername).toLowerCase()]
      );
      rows = staffRows;
    }

    if (rows.length === 0 && phone.length >= 7) {
      const clinics = await fetchAll('eopd_clinics');
      if (clinics[0] && phonesMatch(clinics[0].contactNumber, phone)) {
        const [adminRows] = await pool.query(
          "SELECT username, role, name, password_hash, active FROM eopd_staff_auth WHERE LOWER(username) = 'admin' LIMIT 1"
        );
        rows = adminRows;
      }
    }

    if (rows.length === 0 || !rows[0].active || !verifyPassword(String(password), rows[0].password_hash)) {
      req.auditActor = { username: phone || unameFallback, role: 'STAFF' };
      req.auditAction = 'LOGIN_FAILED';
      return res.status(401).json({ error: 'Invalid phone number or password' });
    }

    if (!matched) {
      matched = staff.find(
        (s) => s.loginUsername && s.loginUsername.toLowerCase() === String(rows[0].username).toLowerCase()
      );
    }
    const user = {
      userSub: rows[0].username,
      username: rows[0].username,
      phoneNumber: matched?.phoneNumber || phone || rows[0].username,
      name: matched?.name || rows[0].name || rows[0].username,
      role: matched?.role || rows[0].role,
      staffId: matched?.id || '',
    };

    const token = await signStaffJwt(user);
    req.auditActor = { username: user.username, role: user.role };
    req.auditAction = 'LOGIN';
    setAuthCookies(res, token, 8 * 3600);

    return res.json({
      user,
      jwt: { alg: 'HS256', iss: 'eopd-staff-portal', sub: user.username },
    });
  } catch (err) {
    return res.status(500).json({ error: `Login error: ${err instanceof Error ? err.message : String(err)}` });
  }
});

router.post('/auth/reset-password', async (req, res) => {
  try {
    const { phoneNumber, fullName, username, newPassword } = req.body || {};
    const phone = normalizePhone(phoneNumber);
    const nameInput = String(fullName || '').trim().toLowerCase();
    const unameInput = String(username || '').trim().toLowerCase();
    const nextPw = String(newPassword || '');

    if (phone.length < 7 || (!nameInput && !unameInput) || nextPw.length < 4) {
      return res.status(400).json({
        error: 'Registered phone number, full name, and new password (min 4 chars) are required.',
      });
    }

    const staff = await fetchAll('eopd_staff');
    const member = staff.find((s) => phonesMatch(s.phoneNumber, phone));

    let targetAuthUsername = '';
    let verified = false;
    if (member) {
      const nameMatches = nameInput && String(member.name || '').trim().toLowerCase() === nameInput;
      const unameMatches = unameInput && String(member.loginUsername || '').trim().toLowerCase() === unameInput;
      if (nameMatches || unameMatches) {
        verified = true;
        targetAuthUsername = String(member.loginUsername || phone).trim().toLowerCase();
      }
    } else {
      const clinics = await fetchAll('eopd_clinics');
      const clinic = clinics[0];
      if (clinic && phonesMatch(clinic.contactNumber, phone)) {
        const clinicNameMatches =
          nameInput &&
          (String(clinic.name || '').trim().toLowerCase() === nameInput || nameInput === 'clinic admin');
        if (clinicNameMatches || unameInput === 'admin') {
          verified = true;
          targetAuthUsername = 'admin';
        }
      }
    }

    if (!verified) {
      return res.status(401).json({ error: 'Phone number and full name do not match our records.' });
    }

    let [uRows] = await pool.query(
      'SELECT username FROM eopd_staff_auth WHERE LOWER(username) = ? AND active = 1 LIMIT 1',
      [targetAuthUsername]
    );
    if (uRows.length === 0 && targetAuthUsername !== phone) {
      [uRows] = await pool.query(
        'SELECT username FROM eopd_staff_auth WHERE LOWER(username) = ? AND active = 1 LIMIT 1',
        [phone]
      );
    }
    if (uRows.length === 0) {
      return res.status(404).json({ error: 'Active login account not found for this phone number.' });
    }

    await pool.query('UPDATE eopd_staff_auth SET password_hash = ? WHERE username = ?', [
      hashPassword(nextPw),
      uRows[0].username,
    ]);
    req.auditActor = { username: uRows[0].username, role: member?.role || 'ADMIN' };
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
      .sign(JWT_SECRET_KEY);

    setAuthCookies(res, token, 7200);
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
