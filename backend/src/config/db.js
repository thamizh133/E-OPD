import fs from 'node:fs';
import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
  host: process.env.DB_HOST || 'db',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || process.env.DB_USERNAME || 'openemr',
  password: process.env.DB_PASSWORD || 'openemr',
  database: process.env.DB_NAME || process.env.DB_DATABASE || 'test',
  ...(process.env.DB_SSL === 'true' ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } } : {}),
  waitForConnections: true,
  connectionLimit: 10,
});

export function parseJsonCol(val) {
  if (typeof val === 'string') return JSON.parse(val);
  return val;
}

export async function fetchAll(table, orderBy = 'updated_at ASC') {
  const [rows] = await pool.query(`SELECT data FROM ${table} ORDER BY ${orderBy}`);
  return rows.map((r) => parseJsonCol(r.data));
}

export async function fetchBootstrap() {
  const [clinics, staff, patients, visits, inventory, labCatalog, prescriptions, labReports, bills, alerts, dischargeSummaries, clinicalNotes] =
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
      fetchAll('eopd_discharge_summaries', 'updated_at DESC'),
      fetchAll('eopd_clinical_notes', 'updated_at DESC'),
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
    dischargeSummaries,
    clinicalNotes,
  };
}

export async function initSchema(afterSchemaCallback) {
  const sql = fs.readFileSync(new URL('../../schema.sql', import.meta.url), 'utf8');
  const statements = sql
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);

  for (let attempt = 1; attempt <= 15; attempt++) {
    try {
      for (const stmt of statements) {
        await pool.query(stmt);
      }
      if (afterSchemaCallback) {
        await afterSchemaCallback();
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
