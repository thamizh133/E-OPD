import cors from 'cors';
import express from 'express';
import mysql from 'mysql2/promise';

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'db',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'openemr',
  password: process.env.DB_PASSWORD || 'openemr',
  database: process.env.DB_NAME || 'openemr',
  waitForConnections: true,
  connectionLimit: 10,
});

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
      fetchAll('eopd_alerts'),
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

app.get('/eopd-api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'mariadb' });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
});

app.get('/eopd-api/bootstrap', async (_req, res) => {
  try {
    res.json(await fetchBootstrap());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.put('/eopd-api/clinic', async (req, res) => {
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

app.post('/eopd-api/staff', async (req, res) => {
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

app.post('/eopd-api/patients', async (req, res) => {
  try {
    const p = req.body;
    await pool.query(
      'INSERT INTO eopd_patients (mrn, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)',
      [p.mrn, JSON.stringify(p)]
    );
    res.json({ patients: await fetchAll('eopd_patients') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/patients/bulk', async (req, res) => {
  try {
    const list = Array.isArray(req.body) ? req.body : [];
    for (const p of list) {
      await pool.query(
        'INSERT INTO eopd_patients (mrn, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)',
        [p.mrn, JSON.stringify(p)]
      );
    }
    res.json({ patients: await fetchAll('eopd_patients') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/visits', async (req, res) => {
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

app.post('/eopd-api/visits/bulk', async (req, res) => {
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

app.post('/eopd-api/inventory', async (req, res) => {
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

app.post('/eopd-api/inventory/bulk', async (req, res) => {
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

app.delete('/eopd-api/inventory/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM eopd_inventory WHERE id = ?', [req.params.id]);
    res.json({ inventory: await fetchAll('eopd_inventory') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/lab-catalog', async (req, res) => {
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

app.delete('/eopd-api/lab-catalog/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM eopd_lab_catalog WHERE id = ?', [req.params.id]);
    res.json({ labCatalog: await fetchAll('eopd_lab_catalog') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/prescriptions', async (req, res) => {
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

app.delete('/eopd-api/prescriptions/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM eopd_prescriptions WHERE id = ?', [req.params.id]);
    res.json({ prescriptions: await fetchAll('eopd_prescriptions') });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/eopd-api/lab-reports', async (req, res) => {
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

app.post('/eopd-api/bills', async (req, res) => {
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

app.post('/eopd-api/alerts', async (req, res) => {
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

app.post('/eopd-api/alerts/:id/ack', async (req, res) => {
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

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`E-OPD live DB API listening on port ${port}`);
});
