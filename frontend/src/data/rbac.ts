import { PageId, Role } from '../types/eopd';

export type CrudAccess = 'CRUD' | 'CRU' | 'READ' | 'NONE';

export type ResourceKey =
  | 'clinic'
  | 'staff_profiles'
  | 'patient_profile'
  | 'patient_vitals'
  | 'patient_triage'
  | 'e_prescription'
  | 'lab_tests_catalog'
  | 'lab_report'
  | 'inventory'
  | 'billing'
  | 'discharge_summary'
  | 'clinical_notes';

export const ROLE_META: Record<
  Role,
  {
    label: string;
    shortLabel: string;
    colorHex: string;
    borderHex: string;
    badgeClass: string;
    defaultPage: PageId;
  }
> = {
  ADMIN: {
    label: 'Admin / Entity',
    shortLabel: 'ADMIN',
    colorHex: '#99FFFF',
    borderHex: '#0e9aa7',
    badgeClass: 'flow-badge-ADMIN',
    defaultPage: 'Admin_Dashboard_Page',
  },
  DOCTOR: {
    label: 'Doctor',
    shortLabel: 'DOCTOR',
    colorHex: '#CCFF99',
    borderHex: '#5a9e1a',
    badgeClass: 'flow-badge-DOCTOR',
    defaultPage: 'Patient_Triage_page',
  },
  NURSE: {
    label: 'Nurse / OP Staff',
    shortLabel: 'NURSE',
    colorHex: '#FFFF66',
    borderHex: '#caaa00',
    badgeClass: 'flow-badge-NURSE',
    defaultPage: 'Existing_Patient_Details_page',
  },
  LAB_TECH: {
    label: 'Lab Technician',
    shortLabel: 'LAB',
    colorHex: '#ffe6cc',
    borderHex: '#d79b00',
    badgeClass: 'flow-badge-LAB_TECH',
    defaultPage: 'Lab_Report_Entry_Page',
  },
  PHARMACIST: {
    label: 'Pharmacist',
    shortLabel: 'PHARMACIST',
    colorHex: '#e1d5e7',
    borderHex: '#9673a6',
    badgeClass: 'flow-badge-PHARMACIST',
    defaultPage: 'Billing_Page',
  },
  PATIENT: {
    label: 'Patient Portal',
    shortLabel: 'PATIENT',
    colorHex: '#e0f2fe',
    borderHex: '#0284c7',
    badgeClass: 'flow-badge-FORMS',
    defaultPage: 'Patient_Portal_Page',
  },
};

/**
 * Separate URL path for each of the 25 pages from `Pages List`
 */
export const PAGE_ROUTES: Record<PageId, string> = {
  Signup_Login: '/login',
  Clinic_Registration_Form: '/clinic-registration',
  Approval_Pending_Page: '/approval-pending',
  Clinic_Profile_Page: '/clinic-profile',
  Inventory_Page: '/inventory',
  Settings_Page: '/settings',
  Admin_Dashboard_Page: '/admin-dashboard',
  Doctor_Signup_page: '/signup/doctor',
  'Nurse/Staff_Signup_page': '/signup/nurse',
  New_Patient_Signup_page: '/patients/new',
  Existing_Patient_Details_page: '/patients',
  Patient_Vitals_page: '/vitals',
  Patient_Triage_page: '/triage',
  Prescribed_Patients_Page: '/patients/prescribed',
  Pharmacist_Signup_page: '/signup/pharmacist',
  Lab_Technician_Signup_page: '/signup/lab-tech',
  Doctor_Profile_Page: '/profile/doctor',
  Nurse_Profile_Page: '/profile/nurse',
  Lab_Technician_Profile_Page: '/profile/lab-tech',
  Pharmacist_Profile_Page: '/profile/pharmacist',
  Admin_Signup_page: '/signup/admin',
  Admin_Profile_Page: '/profile/admin',
  E_Prescription_Generation: '/e-prescription/generate',
  E_Prescription_View: '/e-prescription/view',
  Billing_Page: '/billing',
  Lab_Report_Entry_Page: '/lab/entry',
  Lab_Report_Create_Page: '/lab/create',
  Lab_Report_Print_Page: '/lab/print',
  Patient_Login_Page: '/patient/login',
  Patient_Portal_Page: '/patient/dashboard',
  Patient_Records_Page: '/patient/records',
  Patient_Reports_Page: '/patient/reports',
  Patient_Bills_Page: '/patient/bills',
  Activity_Log_Page: '/activity-logs',
  Discharge_Summary_Page: '/discharge-summary',
  Clinical_Notes_Page: '/clinical-notes',
};

export function resolvePageFromPath(pathname: string): PageId {
  const clean = pathname.replace(/\/+$/, '') || '/login';
  const entry = (Object.entries(PAGE_ROUTES) as [PageId, string][]).find(([, route]) => route === clean);
  return entry ? entry[0] : 'Signup_Login';
}

export const PUBLIC_PAGES: PageId[] = [
  'Signup_Login',
  'Patient_Login_Page',
];

/**
 * Strict MemoTrack-style Role-Based Page Access (aligned to Flowchart Page 2 & Page 3)
 */
export const ROLE_ALLOWED_PAGES: Record<Role, PageId[]> = {
  ADMIN: [
    'Admin_Dashboard_Page',
    'Clinic_Profile_Page',
    'Settings_Page',
    'Admin_Signup_page',
    'Admin_Profile_Page',
    'Doctor_Signup_page',
    'Doctor_Profile_Page',
    'Nurse/Staff_Signup_page',
    'Nurse_Profile_Page',
    'Lab_Technician_Signup_page',
    'Lab_Technician_Profile_Page',
    'Pharmacist_Signup_page',
    'Pharmacist_Profile_Page',
    'New_Patient_Signup_page',
    'Existing_Patient_Details_page',
    'Prescribed_Patients_Page',
    'E_Prescription_View',
    'Lab_Report_Entry_Page',
    'Lab_Report_Print_Page',
    'Inventory_Page',
    'Activity_Log_Page',
    'Clinical_Notes_Page',
  ],
  DOCTOR: [
    'Patient_Triage_page',
    'Prescribed_Patients_Page',
    'Existing_Patient_Details_page',
    'New_Patient_Signup_page',
    'Patient_Vitals_page',
    'E_Prescription_Generation',
    'E_Prescription_View',
    'Lab_Report_Entry_Page',
    'Lab_Report_Print_Page',
    'Inventory_Page',
    'Clinic_Profile_Page',
    'Discharge_Summary_Page',
    'Clinical_Notes_Page',
  ],
  NURSE: [
    'New_Patient_Signup_page',
    'Existing_Patient_Details_page',
    'Prescribed_Patients_Page',
    'Patient_Vitals_page',
    'Patient_Triage_page',
    'Prescribed_Patients_Page',
    'E_Prescription_View',
    'Lab_Report_Print_Page',
    'Clinic_Profile_Page',
    'Discharge_Summary_Page',
    'Clinical_Notes_Page',
  ],
  LAB_TECH: [
    'Lab_Report_Entry_Page',
    'Lab_Report_Create_Page',
    'Lab_Report_Print_Page',
    'E_Prescription_View',
    'Inventory_Page',
    'Clinic_Profile_Page',
  ],
  PHARMACIST: [
    'Billing_Page',
    'Inventory_Page',
    'E_Prescription_View',
    'Clinic_Profile_Page',
  ],
  PATIENT: [
    'Patient_Portal_Page',
    'Patient_Records_Page',
    'Patient_Reports_Page',
    'Patient_Bills_Page',
    'E_Prescription_View',
    'Lab_Report_Print_Page',
  ],
};

export function isPageAllowedForRole(role: Role, page: PageId): boolean {
  return ROLE_ALLOWED_PAGES[role].includes(page);
}

/**
 * Exact CRUD / CRU / READ permissions from Page 2 (`Workflow`) of E_OPD_ATTRIBUTES_FLOWCHART.drawio
 */
export const RBAC_MATRIX: Record<Role, Record<ResourceKey, CrudAccess>> = {
  ADMIN: {
    clinic: 'CRUD',
    staff_profiles: 'CRUD',
    patient_profile: 'CRUD',
    patient_vitals: 'READ',
    patient_triage: 'CRU',
    e_prescription: 'READ',
    lab_tests_catalog: 'CRUD',
    lab_report: 'READ',
    inventory: 'CRUD',
    billing: 'READ',
    discharge_summary: 'READ',
    clinical_notes: 'READ',
  },
  DOCTOR: {
    clinic: 'READ',
    staff_profiles: 'NONE',
    patient_profile: 'CRUD',
    patient_vitals: 'CRUD',
    patient_triage: 'CRUD',
    e_prescription: 'CRUD',
    lab_tests_catalog: 'CRUD',
    lab_report: 'READ',
    inventory: 'READ',
    billing: 'NONE',
    discharge_summary: 'CRUD',
    clinical_notes: 'CRUD',
  },
  NURSE: {
    clinic: 'READ',
    staff_profiles: 'NONE',
    patient_profile: 'CRU',
    patient_vitals: 'CRU',
    patient_triage: 'CRU',
    e_prescription: 'READ',
    lab_tests_catalog: 'NONE',
    lab_report: 'READ',
    inventory: 'READ',
    billing: 'NONE',
    discharge_summary: 'CRU',
    clinical_notes: 'CRUD',
  },
  LAB_TECH: {
    clinic: 'READ',
    staff_profiles: 'NONE',
    patient_profile: 'READ',
    patient_vitals: 'NONE',
    patient_triage: 'NONE',
    e_prescription: 'READ',
    lab_tests_catalog: 'CRUD',
    lab_report: 'CRU',
    inventory: 'READ',
    billing: 'NONE',
    discharge_summary: 'NONE',
    clinical_notes: 'NONE',
  },
  PHARMACIST: {
    clinic: 'READ',
    staff_profiles: 'NONE',
    patient_profile: 'READ',
    patient_vitals: 'NONE',
    patient_triage: 'NONE',
    e_prescription: 'READ',
    lab_tests_catalog: 'NONE',
    lab_report: 'NONE',
    inventory: 'CRU',
    billing: 'CRU',
    discharge_summary: 'NONE',
    clinical_notes: 'NONE',
  },
  PATIENT: {
    clinic: 'READ',
    staff_profiles: 'NONE',
    patient_profile: 'READ',
    patient_vitals: 'READ',
    patient_triage: 'NONE',
    e_prescription: 'READ',
    lab_tests_catalog: 'NONE',
    lab_report: 'READ',
    inventory: 'NONE',
    billing: 'READ',
    discharge_summary: 'NONE',
    clinical_notes: 'NONE',
  },
};

export function canCreate(role: Role, resource: ResourceKey): boolean {
  const perm = RBAC_MATRIX[role][resource];
  return perm === 'CRUD' || perm === 'CRU';
}

export function canEdit(role: Role, resource: ResourceKey): boolean {
  const perm = RBAC_MATRIX[role][resource];
  return perm === 'CRUD' || perm === 'CRU';
}

export function canDelete(role: Role, resource: ResourceKey): boolean {
  return RBAC_MATRIX[role][resource] === 'CRUD';
}

export function canRead(role: Role, resource: ResourceKey): boolean {
  return RBAC_MATRIX[role][resource] !== 'NONE';
}
