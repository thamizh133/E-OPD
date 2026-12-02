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
  | 'billing';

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
};

/**
 * Exact CRUD / CRU / READ permissions from Page 2 (`Workflow`) of E_OPD_ATTRIBUTES_FLOWCHART.drawio
 */
export const RBAC_MATRIX: Record<Role, Record<ResourceKey, CrudAccess>> = {
  ADMIN: {
    clinic: 'CRUD',
    staff_profiles: 'CRUD',
    patient_profile: 'CRUD',
    patient_vitals: 'READ',
    patient_triage: 'READ',
    e_prescription: 'READ',
    lab_tests_catalog: 'CRUD',
    lab_report: 'READ',
    inventory: 'CRUD',
    billing: 'READ',
  },
  DOCTOR: {
    clinic: 'READ',
    staff_profiles: 'CRU',
    patient_profile: 'CRUD',
    patient_vitals: 'CRUD',
    patient_triage: 'CRUD',
    e_prescription: 'CRUD',
    lab_tests_catalog: 'CRUD',
    lab_report: 'READ',
    inventory: 'READ',
    billing: 'NONE',
  },
  NURSE: {
    clinic: 'READ',
    staff_profiles: 'READ',
    patient_profile: 'CRU',
    patient_vitals: 'CRU',
    patient_triage: 'CRU',
    e_prescription: 'READ',
    lab_tests_catalog: 'NONE',
    lab_report: 'READ',
    inventory: 'READ',
    billing: 'NONE',
  },
  LAB_TECH: {
    clinic: 'READ',
    staff_profiles: 'READ',
    patient_profile: 'READ',
    patient_vitals: 'NONE',
    patient_triage: 'NONE',
    e_prescription: 'READ', // READ lab test request
    lab_tests_catalog: 'CRUD',
    lab_report: 'CRU',
    inventory: 'READ',
    billing: 'NONE',
  },
  PHARMACIST: {
    clinic: 'READ',
    staff_profiles: 'READ',
    patient_profile: 'READ',
    patient_vitals: 'NONE',
    patient_triage: 'NONE',
    e_prescription: 'READ', // READ ONLY for billing
    lab_tests_catalog: 'NONE',
    lab_report: 'NONE',
    inventory: 'CRU',
    billing: 'CRU',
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
