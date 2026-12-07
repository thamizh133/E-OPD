export const RBAC_MATRIX = {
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
    staff_profiles: 'NONE',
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
    staff_profiles: 'NONE',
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
    staff_profiles: 'NONE',
    patient_profile: 'READ',
    patient_vitals: 'NONE',
    patient_triage: 'NONE',
    e_prescription: 'READ',
    lab_tests_catalog: 'CRUD',
    lab_report: 'CRU',
    inventory: 'READ',
    billing: 'NONE',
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
  },
};

export function hasAccess(role, resource, action) {
  const perm = RBAC_MATRIX[role]?.[resource] || 'NONE';
  if (perm === 'NONE') return false;
  if (action === 'read') return true;
  if (action === 'create' || action === 'update') return perm === 'CRU' || perm === 'CRUD';
  if (action === 'delete') return perm === 'CRUD';
  return false;
}
