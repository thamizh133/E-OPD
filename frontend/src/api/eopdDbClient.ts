import {
  AlertDialogue,
  AuditLogEntry,
  BillRecord,
  ClinicalNoteEntry,
  ClinicRegistration,
  DischargeSummary,
  EPrescription,
  InventoryItem,
  LabReport,
  LabTestCatalogItem,
  Patient,
  Role,
  StaffMember,
  VisitEntry,
} from '../types/eopd';

export interface EopdBootstrapPayload {
  clinic: ClinicRegistration | null;
  staff: StaffMember[];
  patients: Patient[];
  visits: VisitEntry[];
  inventory: InventoryItem[];
  labCatalog: LabTestCatalogItem[];
  prescriptions: EPrescription[];
  labReports: LabReport[];
  bills: BillRecord[];
  alerts: AlertDialogue[];
  dischargeSummaries?: DischargeSummary[];
  clinicalNotes?: ClinicalNoteEntry[];
}

export interface JwtUserSession {
  role: Role;
  name: string;
  username: string;
  userSub?: string;
  patientMrn?: string;
}

export interface JwtMeta {
  alg?: string;
  iss?: string;
  sub?: string;
  exp?: number;
}

const API_BASE = '/eopd-api';

async function dbFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    throw new Error(res.ok ? 'Invalid server response' : `Upload/request failed (${res.status})`);
  }
  if (!res.ok) {
    throw new Error((typeof data.error === 'string' && data.error) || `E-OPD DB API failed (${res.status})`);
  }
  return data as T;
}

export const eopdDb = {
  auth: {
    login: (phoneNumber: string, password: string) =>
      dbFetch<{ user: JwtUserSession; jwt: JwtMeta }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber, password }),
      }),
    me: () => dbFetch<{ user: JwtUserSession; jwt: JwtMeta }>('/auth/me'),
    resetPassword: (phoneNumber: string, fullName: string, newPassword: string) =>
      dbFetch<{ ok: boolean; message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber, fullName, newPassword }),
      }),
    logout: () => dbFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' }),
    authorizeUrl: `${API_BASE}/auth/authorize`,
  },
  patientAuth: {
    login: (userId: string, password: string) =>
      dbFetch<{ user: JwtUserSession; jwt: JwtMeta }>('/patient-auth/login', {
        method: 'POST',
        body: JSON.stringify({ userId, password }),
      }),
    resetPassword: (phoneNumber: string, dob: string, newPassword: string) =>
      dbFetch<{ ok: boolean; message: string }>('/patient-auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber, dob, newPassword }),
      }),
  },
  publicRegisterStaff: (member: StaffMember) =>
    dbFetch<{ ok: boolean; id: string }>('/public/register-staff', {
      method: 'POST',
      body: JSON.stringify(member),
    }),
  bootstrap: () => dbFetch<EopdBootstrapPayload>('/bootstrap'),
  saveClinic: (clinic: ClinicRegistration) =>
    dbFetch<{ clinic: ClinicRegistration }>('/clinic', { method: 'PUT', body: JSON.stringify(clinic) }),
  upsertStaff: (member: StaffMember) =>
    dbFetch<{ staff: StaffMember[] }>('/staff', { method: 'POST', body: JSON.stringify(member) }),
  deleteStaff: (id: string) =>
    dbFetch<{ staff: StaffMember[] }>(`/staff/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  provisionStaff: (staff: StaffMember, username: string, password: string) =>
    dbFetch<{ staff: StaffMember[] }>('/staff/provision', {
      method: 'POST',
      body: JSON.stringify({ staff, username, password }),
    }),
  uploadCertificate: (fileName: string, dataUrl: string) =>
    dbFetch<{ ok: boolean; fileName: string; url: string }>('/staff/upload-certificate', {
      method: 'POST',
      body: JSON.stringify({ fileName, dataUrl }),
    }),
  upsertPatient: (patient: Patient) =>
    dbFetch<{ patients: Patient[] }>('/patients', { method: 'POST', body: JSON.stringify(patient) }),
  bulkPatients: (patients: Patient[]) =>
    dbFetch<{ patients: Patient[] }>('/patients/bulk', { method: 'POST', body: JSON.stringify(patients) }),
  upsertVisit: (visit: VisitEntry) =>
    dbFetch<{ visits: VisitEntry[] }>('/visits', { method: 'POST', body: JSON.stringify(visit) }),
  bulkVisits: (visits: VisitEntry[]) =>
    dbFetch<{ visits: VisitEntry[] }>('/visits/bulk', { method: 'POST', body: JSON.stringify(visits) }),
  upsertInventory: (item: InventoryItem) =>
    dbFetch<{ inventory: InventoryItem[] }>('/inventory', { method: 'POST', body: JSON.stringify(item) }),
  bulkInventory: (items: InventoryItem[]) =>
    dbFetch<{ inventory: InventoryItem[] }>('/inventory/bulk', { method: 'POST', body: JSON.stringify(items) }),
  deleteInventory: (id: string) =>
    dbFetch<{ inventory: InventoryItem[] }>(`/inventory/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  upsertLabCatalog: (item: LabTestCatalogItem) =>
    dbFetch<{ labCatalog: LabTestCatalogItem[] }>('/lab-catalog', { method: 'POST', body: JSON.stringify(item) }),
  deleteLabCatalog: (id: string) =>
    dbFetch<{ labCatalog: LabTestCatalogItem[] }>(`/lab-catalog/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  upsertPrescription: (rx: EPrescription) =>
    dbFetch<{ prescriptions: EPrescription[] }>('/prescriptions', { method: 'POST', body: JSON.stringify(rx) }),
  deletePrescription: (id: string) =>
    dbFetch<{ prescriptions: EPrescription[] }>(`/prescriptions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  upsertLabReport: (rep: LabReport) =>
    dbFetch<{ labReports: LabReport[] }>('/lab-reports', { method: 'POST', body: JSON.stringify(rep) }),
  saveBill: (bill: BillRecord) =>
    dbFetch<{ bills: BillRecord[] }>('/bills', { method: 'POST', body: JSON.stringify(bill) }),
  addAlert: (alert: AlertDialogue) =>
    dbFetch<{ alerts: AlertDialogue[] }>('/alerts', { method: 'POST', body: JSON.stringify(alert) }),
  ackAlert: (id: string) =>
    dbFetch<{ alerts: AlertDialogue[] }>(`/alerts/${encodeURIComponent(id)}/ack`, { method: 'POST' }),
  upsertDischargeSummary: (summary: DischargeSummary) =>
    dbFetch<{ dischargeSummaries: DischargeSummary[] }>('/discharge-summaries', {
      method: 'POST',
      body: JSON.stringify(summary),
    }),
  deleteDischargeSummary: (id: string) =>
    dbFetch<{ dischargeSummaries: DischargeSummary[] }>(`/discharge-summaries/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  upsertClinicalNote: (note: ClinicalNoteEntry) =>
    dbFetch<{ clinicalNotes: ClinicalNoteEntry[] }>('/clinical-notes', {
      method: 'POST',
      body: JSON.stringify(note),
    }),
  deleteClinicalNote: (id: string) =>
    dbFetch<{ clinicalNotes: ClinicalNoteEntry[] }>(`/clinical-notes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getAuditLogs: (params?: { username?: string; role?: string; action?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.username) qs.set('username', params.username);
    if (params?.role) qs.set('role', params.role);
    if (params?.action) qs.set('action', params.action);
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return dbFetch<{ auditLogs: AuditLogEntry[] }>(`/audit-logs${suffix}`);
  },
};
