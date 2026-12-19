import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { fetchAll, fetchBootstrap, parseJsonCol, pool } from '../config/db.js';
import { hasAccess } from '../config/rbac.js';
import { requireAuth, requirePerm } from '../middleware/auth.js';
import { ensurePatientAuthRow, provisionStaffAuthUser } from '../services/authService.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CERT_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/certificates');
fs.mkdirSync(CERT_UPLOAD_DIR, { recursive: true });

const ALLOWED_CERT_MIME = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

function normKey(val) {
  return String(val || '').trim().toLowerCase();
}

function actorKeysMatch(a, b) {
  const ka = normKey(a);
  const kb = normKey(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  const da = ka.replace(/[^0-9]/g, '');
  const db = kb.replace(/[^0-9]/g, '');
  return da.length >= 10 && db.length >= 10 && da.slice(-10) === db.slice(-10);
}

function actorCanEditRecord(user, existing) {
  if (!user || user.role === 'PATIENT') return false;
  if (!existing) return true;
  const owner = existing.createdByUsername || existing.updatedByUsername;
  if (!owner) return true;
  return actorKeysMatch(user.username, owner) || actorKeysMatch(user.phoneNumber, owner);
}

function stampOwnership(incoming, existing, user) {
  const actorUsername = user?.username || '';
  const actorName = user?.name || actorUsername;
  const actorRole = user?.role || 'STAFF';
  return {
    ...incoming,
    createdByUsername: existing?.createdByUsername || actorUsername,
    createdByName: existing?.createdByName || actorName,
    createdByRole: existing?.createdByRole || actorRole,
    updatedByUsername: actorUsername,
    updatedByName: actorName,
    updatedByRole: actorRole,
  };
}

function resolveDoctorMember(user, staffList) {
  if (!user || user.role !== 'DOCTOR') return null;
  const doctors = staffList.filter((s) => s.role === 'DOCTOR');
  return (
    doctors.find((d) => user.staffId && d.id === user.staffId) ||
    doctors.find((d) => d.loginUsername && actorKeysMatch(d.loginUsername, user.username)) ||
    doctors.find((d) => d.phoneNumber && actorKeysMatch(d.phoneNumber, user.username)) ||
    doctors.find((d) => normKey(d.name) === normKey(user.name)) ||
    null
  );
}

async function getLatestVisitForMrn(patientMrn) {
  const [rows] = await pool.query('SELECT data FROM eopd_visits WHERE patient_mrn = ?', [patientMrn]);
  const list = rows
    .map((r) => parseJsonCol(r.data))
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  return list[0] || null;
}

// Public onboarding registration (unverified pending admin approval)
router.post('/public/register-staff', async (req, res) => {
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

router.get('/bootstrap', requireAuth, async (req, res) => {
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
        dischargeSummaries: [],
        clinicalNotes: [],
      });
    }
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.put('/clinic', requireAuth, requirePerm('clinic', 'update'), async (req, res) => {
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

router.post('/staff', requireAuth, requirePerm('staff_profiles', 'update'), async (req, res) => {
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

router.delete('/staff/:id', requireAuth, requirePerm('staff_profiles', 'delete'), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT data FROM eopd_staff WHERE id = ? LIMIT 1', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Staff member not found' });
    }
    const member = parseJsonCol(rows[0].data);
    const uname = String(member?.loginUsername || '').trim().toLowerCase();
    const phoneKey = String(member?.phoneNumber || '').replace(/[^0-9]/g, '');
    const actorUname = String(req.auth?.user?.username || '').toLowerCase();
    if ((uname && uname === actorUname) || (phoneKey && phoneKey === actorUname)) {
      return res.status(400).json({ error: 'You cannot delete your own currently logged-in account.' });
    }
    await pool.query('DELETE FROM eopd_staff WHERE id = ?', [req.params.id]);
    if (uname) {
      await pool.query('DELETE FROM eopd_staff_auth WHERE LOWER(username) = ?', [uname]);
    }
    if (phoneKey && phoneKey !== uname) {
      await pool.query('DELETE FROM eopd_staff_auth WHERE LOWER(username) = ?', [phoneKey]);
    }
    return res.json({ staff: await fetchAll('eopd_staff') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

// ADMIN creates or updates a staff member AND provisions their login credentials
router.post('/staff/provision', requireAuth, async (req, res) => {
  if (req.auth?.user?.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Forbidden: ADMIN role required to provision staff logins' });
  }
  try {
    const { staff, username, password } = req.body || {};
    const phoneKey = String(staff?.phoneNumber || '').replace(/[^0-9]/g, '');
    const uname = phoneKey || String(username || staff?.loginUsername || '').trim().toLowerCase();
    const pw = String(password || '');
    if (!staff?.id || !staff?.role || !staff?.name || phoneKey.length < 7 || pw.length < 4) {
      return res.status(400).json({ error: 'Staff profile, valid phone number, and password (min 4 chars) are required.' });
    }
    await provisionStaffAuthUser({
      username: uname,
      password: pw,
      fullName: staff.name,
      role: staff.role,
    });
    const record = {
      ...staff,
      loginUsername: uname,
      verified: true,
      credentialsCreated: true,
      credentialsShared: true,
    };
    await pool.query(
      'INSERT INTO eopd_staff (id, role, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE role = VALUES(role), data = VALUES(data)',
      [record.id, record.role, JSON.stringify(record)]
    );
    return res.json({ staff: await fetchAll('eopd_staff') });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

router.post('/staff/upload-certificate', requireAuth, requirePerm('staff_profiles', 'update'), (req, res) => {
  try {
    const { fileName, dataUrl } = req.body || {};
    const match = String(dataUrl || '').match(/^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      return res.status(400).json({ error: 'Invalid file format. Please upload a PDF or image.' });
    }
    const ext = ALLOWED_CERT_MIME[match[1].toLowerCase()];
    if (!ext) {
      return res.status(400).json({ error: 'Unsupported file type. Allowed: PDF, PNG, JPG, WEBP.' });
    }
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'File size must be under 5 MB.' });
    }
    const storedName = `${crypto.randomUUID()}.${ext}`;
    fs.writeFileSync(path.join(CERT_UPLOAD_DIR, storedName), buf);
    return res.json({
      ok: true,
      fileName: String(fileName || storedName).slice(0, 120),
      url: `/eopd-api/staff/certificates/${storedName}`,
    });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

router.get('/staff/certificates/:file', requireAuth, requirePerm('staff_profiles', 'read'), (req, res) => {
  const safeName = path.basename(String(req.params.file || ''));
  if (!/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    return res.status(400).json({ error: 'Invalid file name' });
  }
  const fullPath = path.join(CERT_UPLOAD_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Certificate not found' });
  }
  res.removeHeader('X-Frame-Options');
  res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
  return res.sendFile(fullPath);
});

router.post('/patients', requireAuth, requirePerm('patient_profile', 'create'), async (req, res) => {
  try {
    const p = req.body;
    const [existingRows] = await pool.query('SELECT data FROM eopd_patients WHERE mrn = ? LIMIT 1', [p.mrn]);
    const existing = existingRows.length > 0 ? parseJsonCol(existingRows[0].data) : null;
    if (existing && !actorCanEditRecord(req.auth?.user, existing)) {
      const ownerLabel = existing.createdByName || existing.createdByUsername || 'creator';
      return res.status(403).json({
        error: `Read-only record: Only ${ownerLabel} can edit this patient's details.`,
      });
    }
    const stamped = stampOwnership(p, existing, req.auth?.user);
    await pool.query(
      'INSERT INTO eopd_patients (mrn, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)',
      [stamped.mrn, JSON.stringify(stamped)]
    );
    await ensurePatientAuthRow(stamped);
    return res.json({ patients: await fetchAll('eopd_patients') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.post('/patients/bulk', requireAuth, requirePerm('patient_profile', 'create'), async (req, res) => {
  try {
    const list = Array.isArray(req.body) ? req.body : [];
    for (const p of list) {
      const [existingRows] = await pool.query('SELECT data FROM eopd_patients WHERE mrn = ? LIMIT 1', [p.mrn]);
      const existing = existingRows.length > 0 ? parseJsonCol(existingRows[0].data) : null;
      if (existing && !actorCanEditRecord(req.auth?.user, existing)) {
        const ownerLabel = existing.createdByName || existing.createdByUsername || 'creator';
        return res.status(403).json({
          error: `Read-only record: Only ${ownerLabel} can edit ${p.mrn}.`,
        });
      }
      const stamped = stampOwnership(p, existing, req.auth?.user);
      await pool.query(
        'INSERT INTO eopd_patients (mrn, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)',
        [stamped.mrn, JSON.stringify(stamped)]
      );
      await ensurePatientAuthRow(stamped);
    }
    return res.json({ patients: await fetchAll('eopd_patients') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.post('/visits', requireAuth, (req, res, next) => {
  const role = req.auth?.user?.role;
  const v = req.body;
  if (
    hasAccess(role, 'patient_vitals', 'create') ||
    hasAccess(role, 'patient_triage', 'edit') ||
    (role === 'PHARMACIST' && v?.stage === 'Completed')
  ) {
    return next();
  }
  return res.status(403).json({ error: `Forbidden: role ${role || 'NONE'} cannot update visit` });
}, async (req, res) => {
  try {
    const v = req.body;
    const user = req.auth?.user;
    const [existingRows] = await pool.query('SELECT data FROM eopd_visits WHERE id = ? LIMIT 1', [v.id]);
    const existing = existingRows.length > 0 ? parseJsonCol(existingRows[0].data) : null;

    if (user?.role === 'PHARMACIST' && existing) {
      const completed = { ...existing, stage: 'Completed' };
      await pool.query(
        'INSERT INTO eopd_visits (id, patient_mrn, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE patient_mrn = VALUES(patient_mrn), data = VALUES(data)',
        [completed.id, completed.patientMrn, JSON.stringify(completed)]
      );
      return res.json({ visits: await fetchAll('eopd_visits') });
    }

    if (existing && user?.role === 'DOCTOR') {
      const staffList = await fetchAll('eopd_staff');
      const doctorMember = resolveDoctorMember(user, staffList);
      if (!doctorMember || existing.assignedDoctorId !== doctorMember.id) {
        const assignedDoc = staffList.find((s) => s.id === existing.assignedDoctorId);
        return res.status(403).json({
          error: `Only the assigned doctor (${assignedDoc?.name || existing.assignedDoctorId}) can attend this visit.`,
        });
      }
      const latest = await getLatestVisitForMrn(existing.patientMrn);
      if (latest && latest.id !== existing.id && latest.assignedDoctorId !== doctorMember.id) {
        const latestDoc = staffList.find((s) => s.id === latest.assignedDoctorId);
        return res.status(403).json({
          error: `Patient is currently assigned to ${latestDoc?.name || latest.assignedDoctorId}. Previous doctors cannot attend after reassignment.`,
        });
      }
    }

    const vitalsChanged =
      existing &&
      (Number(v.tempF) !== Number(existing.tempF) ||
        Number(v.spo2) !== Number(existing.spo2) ||
        Number(v.pr) !== Number(existing.pr) ||
        String(v.bp) !== String(existing.bp) ||
        String(v.complaints) !== String(existing.complaints));

    if (vitalsChanged && !actorCanEditRecord(user, existing)) {
      const ownerLabel = existing.createdByName || existing.createdByUsername || 'creator';
      return res.status(403).json({
        error: `Read-only vitals: Only ${ownerLabel} can edit recorded vitals/complaints.`,
      });
    }

    const stamped = stampOwnership(v, existing, user);
    await pool.query(
      'INSERT INTO eopd_visits (id, patient_mrn, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE patient_mrn = VALUES(patient_mrn), data = VALUES(data)',
      [stamped.id, stamped.patientMrn, JSON.stringify(stamped)]
    );
    return res.json({ visits: await fetchAll('eopd_visits') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.post('/visits/bulk', requireAuth, requirePerm('patient_vitals', 'create'), async (req, res) => {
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

router.post('/inventory', requireAuth, requirePerm('inventory', 'create'), async (req, res) => {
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

router.post('/inventory/bulk', requireAuth, requirePerm('inventory', 'create'), async (req, res) => {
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

router.delete('/inventory/:id', requireAuth, requirePerm('inventory', 'delete'), async (req, res) => {
  try {
    await pool.query('DELETE FROM eopd_inventory WHERE id = ?', [req.params.id]);
    res.json({ inventory: await fetchAll('eopd_inventory') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post('/lab-catalog', requireAuth, requirePerm('lab_tests_catalog', 'create'), async (req, res) => {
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

router.delete('/lab-catalog/:id', requireAuth, requirePerm('lab_tests_catalog', 'delete'), async (req, res) => {
  try {
    await pool.query('DELETE FROM eopd_lab_catalog WHERE id = ?', [req.params.id]);
    res.json({ labCatalog: await fetchAll('eopd_lab_catalog') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post('/prescriptions', requireAuth, requirePerm('e_prescription', 'create'), async (req, res) => {
  try {
    const rx = req.body;
    const user = req.auth?.user;
    const staffList = await fetchAll('eopd_staff');
    const doctorMember = resolveDoctorMember(user, staffList);

    const [visitRows] = await pool.query('SELECT data FROM eopd_visits WHERE id = ? LIMIT 1', [rx.visitId]);
    if (visitRows.length > 0) {
      const targetVisit = parseJsonCol(visitRows[0].data);
      if (!doctorMember || targetVisit.assignedDoctorId !== doctorMember.id) {
        const assignedDoc = staffList.find((s) => s.id === targetVisit.assignedDoctorId);
        return res.status(403).json({
          error: `Only the assigned doctor (${assignedDoc?.name || targetVisit.assignedDoctorId}) can attend and prescribe for this visit.`,
        });
      }
      const latest = await getLatestVisitForMrn(targetVisit.patientMrn);
      if (latest && latest.id !== targetVisit.id && latest.assignedDoctorId !== doctorMember.id) {
        const latestDoc = staffList.find((s) => s.id === latest.assignedDoctorId);
        return res.status(403).json({
          error: `Patient is currently assigned to ${latestDoc?.name || latest.assignedDoctorId}. Previous doctors cannot attend after reassignment.`,
        });
      }
    }

    const [existingRxRows] = await pool.query('SELECT data FROM eopd_prescriptions WHERE id = ? LIMIT 1', [rx.id]);
    const existingRx = existingRxRows.length > 0 ? parseJsonCol(existingRxRows[0].data) : null;
    if (existingRx && !actorCanEditRecord(user, existingRx)) {
      const ownerLabel = existingRx.createdByName || existingRx.referredBy || 'creator';
      return res.status(403).json({
        error: `Read-only E-Prescription: Only ${ownerLabel} can edit this prescription.`,
      });
    }

    const stamped = stampOwnership(
      {
        ...rx,
        doctorId: doctorMember?.id || rx.doctorId,
        referredBy: doctorMember?.name || rx.referredBy,
      },
      existingRx,
      user
    );
    await pool.query(
      'INSERT INTO eopd_prescriptions (id, visit_id, patient_mrn, data) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE visit_id = VALUES(visit_id), patient_mrn = VALUES(patient_mrn), data = VALUES(data)',
      [stamped.id, stamped.visitId, stamped.patientMrn, JSON.stringify(stamped)]
    );
    return res.json({ prescriptions: await fetchAll('eopd_prescriptions') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.delete('/prescriptions/:id', requireAuth, requirePerm('e_prescription', 'delete'), async (req, res) => {
  try {
    const [existingRxRows] = await pool.query('SELECT data FROM eopd_prescriptions WHERE id = ? LIMIT 1', [req.params.id]);
    const existingRx = existingRxRows.length > 0 ? parseJsonCol(existingRxRows[0].data) : null;
    if (existingRx && !actorCanEditRecord(req.auth?.user, existingRx)) {
      const ownerLabel = existingRx.createdByName || existingRx.referredBy || 'creator';
      return res.status(403).json({
        error: `Read-only E-Prescription: Only ${ownerLabel} can delete this prescription.`,
      });
    }
    await pool.query('DELETE FROM eopd_prescriptions WHERE id = ?', [req.params.id]);
    return res.json({ prescriptions: await fetchAll('eopd_prescriptions') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.get('/discharge-summaries', requireAuth, requirePerm('discharge_summary', 'read'), async (_req, res) => {
  try {
    return res.json({ dischargeSummaries: await fetchAll('eopd_discharge_summaries', 'updated_at DESC') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.post('/discharge-summaries', requireAuth, requirePerm('discharge_summary', 'create'), async (req, res) => {
  try {
    const summary = req.body;
    const user = req.auth?.user;
    if (!summary?.id || !summary?.patientMrn) {
      return res.status(400).json({ error: 'id and patientMrn are required' });
    }
    const [existingRows] = await pool.query('SELECT data FROM eopd_discharge_summaries WHERE id = ? LIMIT 1', [summary.id]);
    const existing = existingRows.length > 0 ? parseJsonCol(existingRows[0].data) : null;
    const stamped = stampOwnership(summary, existing, user);
    await pool.query(
      'INSERT INTO eopd_discharge_summaries (id, patient_mrn, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE patient_mrn = VALUES(patient_mrn), data = VALUES(data)',
      [stamped.id, stamped.patientMrn, JSON.stringify(stamped)]
    );
    return res.json({ dischargeSummaries: await fetchAll('eopd_discharge_summaries', 'updated_at DESC') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.delete('/discharge-summaries/:id', requireAuth, requirePerm('discharge_summary', 'delete'), async (req, res) => {
  try {
    await pool.query('DELETE FROM eopd_discharge_summaries WHERE id = ?', [req.params.id]);
    return res.json({ dischargeSummaries: await fetchAll('eopd_discharge_summaries', 'updated_at DESC') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.get('/clinical-notes', requireAuth, requirePerm('clinical_notes', 'read'), async (_req, res) => {
  try {
    return res.json({ clinicalNotes: await fetchAll('eopd_clinical_notes', 'updated_at DESC') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.post('/clinical-notes', requireAuth, requirePerm('clinical_notes', 'create'), async (req, res) => {
  try {
    const note = req.body;
    const user = req.auth?.user;
    if (!note?.id || !note?.patientMrn) {
      return res.status(400).json({ error: 'id and patientMrn are required' });
    }
    const [existingRows] = await pool.query('SELECT data FROM eopd_clinical_notes WHERE id = ? LIMIT 1', [note.id]);
    const existing = existingRows.length > 0 ? parseJsonCol(existingRows[0].data) : null;
    const stamped = stampOwnership(note, existing, user);
    await pool.query(
      'INSERT INTO eopd_clinical_notes (id, patient_mrn, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE patient_mrn = VALUES(patient_mrn), data = VALUES(data)',
      [stamped.id, stamped.patientMrn, JSON.stringify(stamped)]
    );
    return res.json({ clinicalNotes: await fetchAll('eopd_clinical_notes', 'updated_at DESC') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.delete('/clinical-notes/:id', requireAuth, requirePerm('clinical_notes', 'delete'), async (req, res) => {
  try {
    const [existingRows] = await pool.query('SELECT data FROM eopd_clinical_notes WHERE id = ? LIMIT 1', [req.params.id]);
    const existing = existingRows.length > 0 ? parseJsonCol(existingRows[0].data) : null;
    if (existing && !actorCanEditRecord(req.auth?.user, existing)) {
      const ownerLabel = existing.createdByName || existing.createdByUsername || 'creator';
      return res.status(403).json({
        error: `Creator-only delete: Only ${ownerLabel} can delete this clinical note.`,
      });
    }
    await pool.query('DELETE FROM eopd_clinical_notes WHERE id = ?', [req.params.id]);
    return res.json({ clinicalNotes: await fetchAll('eopd_clinical_notes', 'updated_at DESC') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.post('/lab-reports', requireAuth, (req, res, next) => {
  const role = req.auth?.user?.role;
  const rep = req.body;
  if (hasAccess(role, 'lab_report', 'create') || (role === 'DOCTOR' && rep?.status === 'Requested')) {
    return next();
  }
  return res.status(403).json({ error: `Forbidden: role ${role || 'NONE'} cannot write lab_report` });
}, async (req, res) => {
  try {
    const rep = req.body;
    const role = req.auth?.user?.role;
    const isDoctorRequest = role === 'DOCTOR' && rep?.status === 'Requested';
    if (!isDoctorRequest) {
      const [existingRows] = await pool.query('SELECT data FROM eopd_lab_reports WHERE id = ? LIMIT 1', [rep.id]);
      const existing = existingRows.length > 0 ? parseJsonCol(existingRows[0].data) : null;
      const alreadyReady =
        existing && ['Reported', 'Completed', 'Printed'].includes(String(existing.status || ''));
      if (!alreadyReady) {
        const allBills = await fetchAll('eopd_bills');
        const targetTest = String(rep.testName || '').trim().toLowerCase();
        const paid = allBills.some((b) => {
          const declined =
            Array.isArray(b.declinedLabTests) &&
            b.declinedLabTests.some((t) => String(t || '').trim().toLowerCase() === targetTest);
          if (declined) return false;
          if (rep.prescriptionId && b.prescriptionId === rep.prescriptionId) {
            return true;
          }
          return (
            Boolean(rep.patientMrn) &&
            b.patientMrn === rep.patientMrn &&
            Array.isArray(b.items) &&
            b.items.some(
              (it) =>
                it.category === 'Lab Test' &&
                String(it.brandName || it.productName || '').trim().toLowerCase() === targetTest
            )
          );
        });
        if (!paid) {
          return res.status(403).json({
            error: 'Lab fee unpaid: Patient must pay the bill at Pharmacy & Billing before sample collection or lab result entry.',
          });
        }
      }
    }
    await pool.query(
      'INSERT INTO eopd_lab_reports (id, prescription_id, patient_mrn, data) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE prescription_id = VALUES(prescription_id), patient_mrn = VALUES(patient_mrn), data = VALUES(data)',
      [rep.id, rep.prescriptionId, rep.patientMrn, JSON.stringify(rep)]
    );
    return res.json({ labReports: await fetchAll('eopd_lab_reports') });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.post('/bills', requireAuth, requirePerm('billing', 'create'), async (req, res) => {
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

router.post('/alerts', requireAuth, async (req, res) => {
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

router.post('/alerts/:id/ack', requireAuth, async (req, res) => {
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

router.get('/audit-logs', requireAuth, async (req, res) => {
  if (req.auth?.user?.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Forbidden: ADMIN role required to view audit logs' });
  }
  try {
    const conditions = [];
    const params = [];
    if (req.query.username) {
      conditions.push('actor_username LIKE ?');
      params.push(`%${String(req.query.username).trim()}%`);
    }
    if (req.query.role) {
      conditions.push('actor_role = ?');
      params.push(String(req.query.role).trim());
    }
    if (req.query.action) {
      conditions.push('action = ?');
      params.push(String(req.query.action).trim());
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = Math.min(500, Math.max(10, Number(req.query.limit || 300)));
    const [rows] = await pool.query(
      `SELECT id, actor_username, actor_role, action, entity_type, entity_id, ip_address, created_at FROM eopd_audit_logs ${where} ORDER BY id DESC LIMIT ?`,
      [...params, limit]
    );
    return res.json({ auditLogs: rows });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

export default router;
