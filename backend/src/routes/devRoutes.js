import crypto from 'node:crypto';
import { Router } from 'express';
import { SignJWT } from 'jose';
import { fetchAll, pool } from '../config/db.js';
import { COOKIE_SECURE, DEV_JWT_ISSUER, DEV_PORTAL_PASSWORD, DEV_PORTAL_USERNAME, JWT_SECRET_KEY } from '../config/env.js';
import { requireDevAuth } from '../middleware/auth.js';
import { hashPassword, provisionStaffAuthUser, verifyPassword } from '../services/authService.js';

const router = Router();

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

router.post('/login', async (req, res) => {
  try {
    const { username, phoneNumber, password } = req.body || {};
    const rawId = String(phoneNumber || username || '').trim();
    const phoneDigits = rawId.replace(/[^0-9]/g, '');

    let authedUser = null;

    if (phoneDigits.length >= 7) {
      const [rows] = await pool.query(
        'SELECT id, phone_number, name, password_hash, active FROM eopd_dev_admins WHERE phone_number = ? LIMIT 1',
        [phoneDigits]
      );
      if (rows.length > 0 && rows[0].active && verifyPassword(String(password || ''), rows[0].password_hash)) {
        authedUser = { sub: rows[0].phone_number, name: rows[0].name };
      }
    }

    if (
      !authedUser &&
      DEV_PORTAL_PASSWORD &&
      safeCompare(rawId, DEV_PORTAL_USERNAME) &&
      safeCompare(password || '', DEV_PORTAL_PASSWORD)
    ) {
      authedUser = { sub: DEV_PORTAL_USERNAME, name: 'Root Dev Admin' };
    }

    if (!authedUser) {
      req.auditActor = { username: phoneDigits || rawId || 'unknown', role: 'DEV_ADMIN' };
      req.auditAction = 'DEV_LOGIN_FAILED';
      req.auditDetails = 'Invalid developer credentials';
      return res.status(401).json({ error: 'Invalid developer credentials' });
    }

    req.auditActor = { username: authedUser.sub, role: 'DEV_ADMIN' };
    req.auditAction = 'DEV_LOGIN';
    req.auditEntityId = authedUser.sub;
    req.auditDetails = `Signed in (${authedUser.name})`;
    const token = await new SignJWT({ role: 'DEV_ADMIN', name: authedUser.name })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer(DEV_JWT_ISSUER)
      .setSubject(authedUser.sub)
      .setIssuedAt()
      .setExpirationTime('4h')
      .sign(JWT_SECRET_KEY);

    res.cookie('eopd_dev_jwt', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: COOKIE_SECURE,
      path: '/',
      maxAge: 4 * 3600 * 1000,
    });
    return res.json({ ok: true, username: authedUser.sub });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.post('/logout', (_req, res) => {
  _req.auditActor = { username: DEV_PORTAL_USERNAME, role: 'DEV_ADMIN' };
  _req.auditAction = 'DEV_LOGOUT';
  _req.auditEntityId = DEV_PORTAL_USERNAME;
  _req.auditDetails = 'Signed out of Dev Admin Console';
  res.clearCookie('eopd_dev_jwt', { path: '/' });
  res.json({ ok: true });
});

router.get('/state', requireDevAuth, async (_req, res) => {
  try {
    const [clinics, staff, staffAuthAdmins, devAdminRows, activityLogs] = await Promise.all([
      fetchAll('eopd_clinics'),
      fetchAll('eopd_staff'),
      pool
        .query("SELECT username, name, active FROM eopd_staff_auth WHERE role = 'ADMIN' AND active = 1")
        .then(([r]) => r),
      pool
        .query(
          'SELECT id, phone_number, name, age, sex, degree, email, active FROM eopd_dev_admins ORDER BY created_at ASC'
        )
        .then(([r]) => r)
        .catch(() => []),
      pool
        .query(
          'SELECT id, actor_username, action, entity_type, entity_id, details, ip_address, created_at FROM eopd_dev_audit_logs ORDER BY id DESC LIMIT 100'
        )
        .then(([r]) => r)
        .catch(() => []),
    ]);
    const adminStaff = staff.filter((s) => s.role === 'ADMIN');
    const knownUsernames = new Set(adminStaff.map((a) => String(a.loginUsername || '').toLowerCase()));
    const mergedAdmins = [
      ...adminStaff.map((a) => ({
        id: a.id,
        username: a.loginUsername || a.id,
        name: a.name,
        age: a.age ?? 30,
        sex: a.sex || 'Male',
        degree: a.degree || '',
        phone: a.phoneNumber || '-',
        email: a.email || '',
        status: a.verified ? 'Active' : 'Pending',
      })),
      ...staffAuthAdmins
        .filter((u) => !knownUsernames.has(String(u.username || '').toLowerCase()))
        .map((u) => ({
          id: `AUTH:${u.username}`,
          username: u.username,
          name: u.name || 'Administrator',
          age: 30,
          sex: 'Male',
          degree: 'Clinic Administrator',
          phone: '-',
          email: '',
          status: u.active ? 'Active' : 'Inactive',
        })),
    ];
    const devAdmins = devAdminRows.map((d) => ({
      id: d.id,
      phone: d.phone_number,
      name: d.name,
      age: d.age ?? 30,
      sex: d.sex || 'Male',
      degree: d.degree || '-',
      email: d.email || '',
      status: d.active ? 'Active' : 'Inactive',
      isRoot: false,
    }));
    res.json({
      clinic: clinics[0] || null,
      clinics,
      admins: mergedAdmins,
      devAdmins,
      rootDevUsername: DEV_PORTAL_USERNAME,
      staffCount: staff.length,
      activityLogs,
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get('/activity-logs', requireDevAuth, async (_req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, actor_username, action, entity_type, entity_id, details, ip_address, created_at FROM eopd_dev_audit_logs ORDER BY id DESC LIMIT 200'
    );
    return res.json({ logs: rows });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.put('/clinic', requireDevAuth, async (req, res) => {
  try {
    const c = req.body || {};
    const existingList = await fetchAll('eopd_clinics');
    const existing = existingList.find((item) => item.id === (c.id || 'CLINIC-1')) || existingList[0] || {};
    const clinic = {
      ...existing,
      id: c.id || existing.id || 'CLINIC-1',
      registrationType: c.registrationType || existing.registrationType || 'Clinic',
      name: String(c.name || '').trim(),
      establishmentName: String(c.establishmentName || '').trim(),
      establishmentRegNumber: String(c.establishmentRegNumber || '').trim(),
      facilityRequired: String(c.facilityRequired || existing.facilityRequired || 'OPD Clinic'),
      bioWasteOpted: Boolean(c.bioWasteOpted),
      disposalFacilitatorName: String(c.disposalFacilitatorName || ''),
      hasPharmacy: Boolean(c.hasPharmacy),
      hasLab: Boolean(c.hasLab),
      staffCounts: c.staffCounts || existing.staffCounts || { nurses: 0, pharmacists: 0, labTechs: 0, otherStaff: 0 },
      doctorCount: Number(c.doctorCount ?? existing.doctorCount ?? 0),
      doctorNames: Array.isArray(c.doctorNames) ? c.doctorNames : existing.doctorNames || [],
      pharmacyDIN: String(c.pharmacyDIN || ''),
      gstin: String(c.gstin || ''),
      bedCount: Number(c.bedCount || 0),
      address: String(c.address || ''),
      contactNumber: String(c.contactNumber || ''),
      approvalStatus: c.approvalStatus === 'Pending' ? 'Pending' : 'Approved',
      submittedAt: c.submittedAt || existing.submittedAt || new Date().toISOString(),
    };
    if (!clinic.establishmentName) {
      return res.status(400).json({ error: 'Establishment name is required' });
    }
    await pool.query(
      'INSERT INTO eopd_clinics (id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)',
      [clinic.id, JSON.stringify(clinic)]
    );
    req.auditAction = 'CLINIC_UPDATE';
    req.auditEntityId = clinic.id;
    req.auditDetails = `${clinic.establishmentName} (${clinic.approvalStatus})`;
    return res.json({ ok: true, clinic });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.post('/admins', requireDevAuth, async (req, res) => {
  try {
    const { password, fullName, age, sex, degree, phoneNumber = '', email = '' } = req.body || {};
    const phoneDigits = String(phoneNumber || '').replace(/[^0-9]/g, '');
    const uname = phoneDigits;
    const parsedAge = Number(age);
    const normalizedSex = ['Male', 'Female', 'Other'].includes(String(sex)) ? String(sex) : '';
    const trimmedDegree = String(degree || '').trim();
    if (
      !uname ||
      uname.length < 7 ||
      !password ||
      String(password).length < 4 ||
      !String(fullName || '').trim() ||
      !Number.isFinite(parsedAge) ||
      parsedAge < 18 ||
      parsedAge > 100 ||
      !normalizedSex ||
      !trimmedDegree
    ) {
      return res.status(400).json({
        error: 'Full name, age (18-100), sex, education/degree, valid phone number, and password (min 4 chars) are required',
      });
    }
    await provisionStaffAuthUser({
      username: uname,
      password,
      fullName: String(fullName).trim(),
      role: 'ADMIN',
    });
    const adminStaff = {
      id: `STF-ADMIN-${uname}`,
      role: 'ADMIN',
      name: String(fullName).trim(),
      age: parsedAge,
      sex: normalizedSex,
      degree: trimmedDegree,
      degreeCertificateName: '-',
      address: 'Clinic Administration',
      phoneNumber: String(phoneNumber || '').trim(),
      email: String(email || '').trim(),
      verified: true,
      credentialsCreated: true,
      credentialsShared: true,
      consentSigned: true,
      consentSignedAt: new Date().toISOString(),
      loginUsername: uname,
      createdAt: new Date().toISOString(),
    };
    await pool.query(
      'INSERT INTO eopd_staff (id, role, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE role = VALUES(role), data = VALUES(data)',
      [adminStaff.id, 'ADMIN', JSON.stringify(adminStaff)]
    );
    req.auditAction = 'ADMIN_CREATE';
    req.auditEntityId = adminStaff.id;
    req.auditDetails = `${adminStaff.name} (${adminStaff.phoneNumber})`;
    const staff = await fetchAll('eopd_staff');
    return res.json({ ok: true, admin: adminStaff, admins: staff.filter((s) => s.role === 'ADMIN') });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

router.put('/admins/:id', requireDevAuth, async (req, res) => {
  try {
    const rawId = decodeURIComponent(req.params.id || '');
    const { password, fullName, age, sex, degree, phoneNumber = '', email = '' } = req.body || {};
    const phoneDigits = String(phoneNumber || '').replace(/[^0-9]/g, '');
    const parsedAge = Number(age);
    const normalizedSex = ['Male', 'Female', 'Other'].includes(String(sex)) ? String(sex) : '';
    const trimmedDegree = String(degree || '').trim();
    const trimmedName = String(fullName || '').trim();
    const nextPassword = String(password || '');

    if (
      !rawId ||
      !trimmedName ||
      !Number.isFinite(parsedAge) ||
      parsedAge < 18 ||
      parsedAge > 100 ||
      !normalizedSex ||
      !trimmedDegree ||
      phoneDigits.length < 7 ||
      (nextPassword && nextPassword.length < 4)
    ) {
      return res.status(400).json({
        error: 'Full name, age (18-100), sex, education/degree, valid phone number, and optional password (min 4 chars) are required',
      });
    }

    const staff = await fetchAll('eopd_staff');
    const isAuthOnly = rawId.startsWith('AUTH:');
    const existing = isAuthOnly ? null : staff.find((s) => s.id === rawId && s.role === 'ADMIN');
    const oldUsername = isAuthOnly
      ? rawId.slice(5).toLowerCase()
      : String(existing?.loginUsername || '').trim().toLowerCase();

    const updatedAdmin = {
      ...(existing || {}),
      id: isAuthOnly ? `STF-ADMIN-${phoneDigits}` : rawId,
      role: 'ADMIN',
      name: trimmedName,
      age: parsedAge,
      sex: normalizedSex,
      degree: trimmedDegree,
      degreeCertificateName: existing?.degreeCertificateName || '-',
      address: existing?.address || 'Clinic Administration',
      phoneNumber: String(phoneNumber || '').trim(),
      email: String(email || '').trim(),
      verified: true,
      credentialsCreated: true,
      credentialsShared: true,
      consentSigned: existing?.consentSigned ?? true,
      consentSignedAt: existing?.consentSignedAt || new Date().toISOString(),
      loginUsername: phoneDigits,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };

    if (nextPassword) {
      if (oldUsername && oldUsername !== phoneDigits) {
        await pool.query('DELETE FROM eopd_staff_auth WHERE LOWER(username) = ?', [oldUsername]);
      }
      await provisionStaffAuthUser({
        username: phoneDigits,
        password: nextPassword,
        fullName: trimmedName,
        role: 'ADMIN',
      });
    } else if (oldUsername) {
      await pool.query(
        'UPDATE eopd_staff_auth SET username = ?, name = ? WHERE LOWER(username) = ?',
        [phoneDigits, trimmedName, oldUsername]
      );
    }

    await pool.query(
      'INSERT INTO eopd_staff (id, role, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE role = VALUES(role), data = VALUES(data)',
      [updatedAdmin.id, 'ADMIN', JSON.stringify(updatedAdmin)]
    );
    req.auditAction = 'ADMIN_UPDATE';
    req.auditEntityId = updatedAdmin.id;
    req.auditDetails = `${updatedAdmin.name} (${updatedAdmin.phoneNumber})`;

    return res.json({ ok: true, admin: updatedAdmin });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

router.delete('/admins/:id', requireDevAuth, async (req, res) => {
  try {
    const rawId = decodeURIComponent(req.params.id || '');
    if (!rawId) return res.status(400).json({ error: 'Admin id is required' });

    if (rawId.startsWith('AUTH:')) {
      const uname = rawId.slice(5).toLowerCase();
      await pool.query('DELETE FROM eopd_staff_auth WHERE LOWER(username) = ?', [uname]);
      req.auditAction = 'ADMIN_DELETE';
      req.auditEntityId = rawId;
      req.auditDetails = `Removed auth-only admin ${uname}`;
      return res.json({ ok: true });
    }

    const staff = await fetchAll('eopd_staff');
    const existing = staff.find((s) => s.id === rawId && s.role === 'ADMIN');
    if (!existing) {
      return res.status(404).json({ error: 'Admin profile not found' });
    }

    const uname = String(existing.loginUsername || '').trim().toLowerCase();
    const phoneKey = String(existing.phoneNumber || '').replace(/[^0-9]/g, '');
    await pool.query('DELETE FROM eopd_staff WHERE id = ?', [rawId]);
    if (uname) {
      await pool.query('DELETE FROM eopd_staff_auth WHERE LOWER(username) = ?', [uname]);
    }
    if (phoneKey && phoneKey !== uname) {
      await pool.query('DELETE FROM eopd_staff_auth WHERE LOWER(username) = ?', [phoneKey]);
    }
    req.auditAction = 'ADMIN_DELETE';
    req.auditEntityId = rawId;
    req.auditDetails = `${existing.name} (${existing.phoneNumber || uname || rawId})`;
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

router.post('/dev-admins', requireDevAuth, async (req, res) => {
  try {
    const { fullName, age, sex, phoneNumber, degree, email = '', password } = req.body || {};
    const phoneDigits = String(phoneNumber || '').replace(/[^0-9]/g, '');
    const parsedAge = Number(age);
    const normalizedSex = ['Male', 'Female', 'Other'].includes(String(sex)) ? String(sex) : '';
    const trimmedDegree = String(degree || '').trim();
    const trimmedName = String(fullName || '').trim();
    if (
      !trimmedName ||
      !Number.isFinite(parsedAge) ||
      parsedAge < 18 ||
      parsedAge > 100 ||
      !normalizedSex ||
      !trimmedDegree ||
      phoneDigits.length < 7 ||
      !password ||
      String(password).length < 4
    ) {
      return res.status(400).json({
        error: 'Full name, age (18-100), sex, education/degree, valid phone number, and password (min 4 chars) are required',
      });
    }
    const id = `DEV-ADM-${phoneDigits}`;
    await pool.query(
      `INSERT INTO eopd_dev_admins (id, phone_number, name, age, sex, degree, email, password_hash, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE name = VALUES(name), age = VALUES(age), sex = VALUES(sex), degree = VALUES(degree), email = VALUES(email), password_hash = VALUES(password_hash), active = 1`,
      [id, phoneDigits, trimmedName, parsedAge, normalizedSex, trimmedDegree, String(email || '').trim(), hashPassword(password)]
    );
    req.auditAction = 'DEV_ADMIN_CREATE';
    req.auditEntityId = id;
    req.auditDetails = `${trimmedName} (${phoneDigits})`;
    return res.json({ ok: true, id });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

router.put('/dev-admins/:id', requireDevAuth, async (req, res) => {
  try {
    const rawId = decodeURIComponent(req.params.id || '');
    const { fullName, age, sex, phoneNumber, degree, email = '', password } = req.body || {};
    const phoneDigits = String(phoneNumber || '').replace(/[^0-9]/g, '');
    const parsedAge = Number(age);
    const normalizedSex = ['Male', 'Female', 'Other'].includes(String(sex)) ? String(sex) : '';
    const trimmedDegree = String(degree || '').trim();
    const trimmedName = String(fullName || '').trim();
    const nextPassword = String(password || '');
    if (
      !rawId ||
      !trimmedName ||
      !Number.isFinite(parsedAge) ||
      parsedAge < 18 ||
      parsedAge > 100 ||
      !normalizedSex ||
      !trimmedDegree ||
      phoneDigits.length < 7 ||
      (nextPassword && nextPassword.length < 4)
    ) {
      return res.status(400).json({
        error: 'Full name, age (18-100), sex, education/degree, valid phone number, and optional password (min 4 chars) are required',
      });
    }
    if (nextPassword) {
      await pool.query(
        'UPDATE eopd_dev_admins SET phone_number = ?, name = ?, age = ?, sex = ?, degree = ?, email = ?, password_hash = ? WHERE id = ?',
        [phoneDigits, trimmedName, parsedAge, normalizedSex, trimmedDegree, String(email || '').trim(), hashPassword(nextPassword), rawId]
      );
    } else {
      await pool.query(
        'UPDATE eopd_dev_admins SET phone_number = ?, name = ?, age = ?, sex = ?, degree = ?, email = ? WHERE id = ?',
        [phoneDigits, trimmedName, parsedAge, normalizedSex, trimmedDegree, String(email || '').trim(), rawId]
      );
    }
    req.auditAction = 'DEV_ADMIN_UPDATE';
    req.auditEntityId = rawId;
    req.auditDetails = `${trimmedName} (${phoneDigits})`;
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

router.delete('/dev-admins/:id', requireDevAuth, async (req, res) => {
  try {
    const rawId = decodeURIComponent(req.params.id || '');
    const [rows] = await pool.query('SELECT id, phone_number, name FROM eopd_dev_admins WHERE id = ? LIMIT 1', [rawId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Dev admin not found' });
    }
    if (String(rows[0].phone_number) === String(req.devUser?.username || '')) {
      return res.status(400).json({ error: 'You cannot delete your own currently logged-in dev-admin account.' });
    }
    await pool.query('DELETE FROM eopd_dev_admins WHERE id = ?', [rawId]);
    req.auditAction = 'DEV_ADMIN_DELETE';
    req.auditEntityId = rawId;
    req.auditDetails = `${rows[0].name} (${rows[0].phone_number})`;
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

export default router;
