import crypto from 'node:crypto';
import { Router } from 'express';
import { SignJWT } from 'jose';
import { fetchAll, pool } from '../config/db.js';
import { COOKIE_SECURE, DEV_JWT_ISSUER, DEV_PORTAL_PASSWORD, DEV_PORTAL_USERNAME, JWT_SECRET_KEY } from '../config/env.js';
import { requireDevAuth } from '../middleware/auth.js';
import { provisionStaffAuthUser } from '../services/authService.js';

const router = Router();

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!DEV_PORTAL_PASSWORD) {
      return res.status(500).json({ error: 'DEV_PORTAL_PASSWORD is not configured' });
    }
    if (!safeCompare(username || '', DEV_PORTAL_USERNAME) || !safeCompare(password || '', DEV_PORTAL_PASSWORD)) {
      return res.status(401).json({ error: 'Invalid developer credentials' });
    }
    const token = await new SignJWT({ role: 'DEV_ADMIN' })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer(DEV_JWT_ISSUER)
      .setSubject(DEV_PORTAL_USERNAME)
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
    return res.json({ ok: true, username: DEV_PORTAL_USERNAME });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie('eopd_dev_jwt', { path: '/' });
  res.json({ ok: true });
});

router.get('/state', requireDevAuth, async (_req, res) => {
  try {
    const [clinics, staff, staffAuthAdmins] = await Promise.all([
      fetchAll('eopd_clinics'),
      fetchAll('eopd_staff'),
      pool
        .query("SELECT username, name, active FROM eopd_staff_auth WHERE role = 'ADMIN' AND active = 1")
        .then(([r]) => r),
    ]);
    const adminStaff = staff.filter((s) => s.role === 'ADMIN');
    const knownUsernames = new Set(adminStaff.map((a) => String(a.loginUsername || '').toLowerCase()));
    const mergedAdmins = [
      ...adminStaff.map((a) => ({
        username: a.loginUsername || a.id,
        name: a.name,
        phone: a.phoneNumber || '-',
        email: a.email || '-',
        status: a.verified ? 'Active' : 'Pending',
      })),
      ...staffAuthAdmins
        .filter((u) => !knownUsernames.has(String(u.username || '').toLowerCase()))
        .map((u) => ({
          username: u.username,
          name: u.name || 'Administrator',
          phone: '-',
          email: '-',
          status: u.active ? 'Active' : 'Inactive',
        })),
    ];
    res.json({
      clinic: clinics[0] || null,
      admins: mergedAdmins,
      staffCount: staff.length,
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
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
    return res.json({ ok: true, clinic });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.post('/admins', requireDevAuth, async (req, res) => {
  try {
    const { username, password, fullName, age, sex, degree, phoneNumber = '', email = '' } = req.body || {};
    const uname = String(username || '').trim().toLowerCase();
    const parsedAge = Number(age);
    const normalizedSex = ['Male', 'Female', 'Other'].includes(String(sex)) ? String(sex) : '';
    const trimmedDegree = String(degree || '').trim();
    if (
      !uname ||
      uname.length < 3 ||
      !password ||
      String(password).length < 4 ||
      !String(fullName || '').trim() ||
      !Number.isFinite(parsedAge) ||
      parsedAge < 18 ||
      parsedAge > 100 ||
      !normalizedSex ||
      !trimmedDegree ||
      String(phoneNumber || '').replace(/[^0-9]/g, '').length < 7
    ) {
      return res.status(400).json({
        error: 'Full name, age (18-100), sex, education/degree, valid phone number, username (min 3 chars), and password (min 4 chars) are required',
      });
    }
    await provisionStaffAuthUser({
      username: uname,
      password,
      fullName: String(fullName).trim(),
      role: 'ADMIN',
    });
    const adminStaff = {
      id: `STF-ADMIN-${uname.toUpperCase()}`,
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
    const staff = await fetchAll('eopd_staff');
    return res.json({ ok: true, admin: adminStaff, admins: staff.filter((s) => s.role === 'ADMIN') });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

export default router;
