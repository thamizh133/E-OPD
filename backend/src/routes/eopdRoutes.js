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

router.post('/patients/bulk', requireAuth, requirePerm('patient_profile', 'create'), async (req, res) => {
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

router.post('/visits', requireAuth, (req, res, next) => {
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
    await pool.query(
      'INSERT INTO eopd_prescriptions (id, visit_id, patient_mrn, data) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE visit_id = VALUES(visit_id), patient_mrn = VALUES(patient_mrn), data = VALUES(data)',
      [rx.id, rx.visitId, rx.patientMrn, JSON.stringify(rx)]
    );
    res.json({ prescriptions: await fetchAll('eopd_prescriptions') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete('/prescriptions/:id', requireAuth, requirePerm('e_prescription', 'delete'), async (req, res) => {
  try {
    await pool.query('DELETE FROM eopd_prescriptions WHERE id = ?', [req.params.id]);
    res.json({ prescriptions: await fetchAll('eopd_prescriptions') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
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
    await pool.query(
      'INSERT INTO eopd_lab_reports (id, prescription_id, patient_mrn, data) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE prescription_id = VALUES(prescription_id), patient_mrn = VALUES(patient_mrn), data = VALUES(data)',
      [rep.id, rep.prescriptionId, rep.patientMrn, JSON.stringify(rep)]
    );
    res.json({ labReports: await fetchAll('eopd_lab_reports') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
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
