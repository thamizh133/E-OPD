import { ClinicRegistration, DiseaseHistoryEntry } from '../types/eopd';

/**
 * Form field template for the 8-row Disease & Medication History table (no hardcoded patient/staff/inventory records).
 */
export const DEFAULT_DISEASE_HISTORY_TEMPLATE: DiseaseHistoryEntry[] = [
  { disease: 'Diabetes', medications: '', active: false },
  { disease: 'Hypertension', medications: '', active: false },
  { disease: 'Asthma', medications: '', active: false },
  { disease: 'Lipidemia', medications: '', active: false },
  { disease: 'Cardiac disease', medications: '', active: false },
  { disease: 'Neurological Disorder', medications: '', active: false },
  { disease: 'Psychiatry disorder', medications: '', active: false },
  { disease: 'Any other', medications: '', active: false },
];

export const INITIAL_CLINIC: ClinicRegistration = {
  id: 'CLINIC-1',
  registrationType: 'Clinic',
  name: '',
  establishmentName: '',
  establishmentRegNumber: '',
  facilityRequired: '',
  bioWasteOpted: false,
  disposalFacilitatorName: '',
  hasPharmacy: true,
  hasLab: true,
  staffCounts: {
    nurses: 0,
    pharmacists: 0,
    labTechs: 0,
    otherStaff: 0,
  },
  doctorCount: 1,
  doctorNames: [],
  pharmacyDIN: '',
  gstin: '',
  inventoryMode: 'Self Made Inventory',
  bedCount: 0,
  address: '',
  contactNumber: '',
  approvalStatus: 'Pending',
  submittedAt: '',
};
