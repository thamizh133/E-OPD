import { ClinicRegistration, DiseaseHistoryEntry, LabTestCatalogItem } from '../types/eopd';

/**
 * Exact 8 Disease & Medication History rows from Page 1 (`Attributes`) of E_OPD_ATTRIBUTES_FLOWCHART.drawio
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
  establishmentName: 'E-OPD Clinic',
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
  pharmacyDIN: '',
  gstin: '',
  inventoryMode: 'Self Made Inventory',
  bedCount: 0,
  address: '',
  contactNumber: '',
  approvalStatus: 'Pending',
  submittedAt: '',
};

/**
 * Exact 8 Tests from Page 2 (`Tests List`) of E_OPD_ATTRIBUTES_FLOWCHART.drawio
 */
export const INITIAL_LAB_TESTS_CATALOG: LabTestCatalogItem[] = [
  {
    id: 'TST-CBC',
    name: 'CBC',
    mode: 'Grouped',
    parameters: [
      { name: 'Hemoglobin (Hb)', unit: 'g/dL', refRange: '13.0 - 17.0' },
      { name: 'Total RBC Count', unit: 'mill/cumm', refRange: '4.5 - 5.5' },
      { name: 'Packed Cell Volume (PCV)', unit: '%', refRange: '40 - 50' },
      { name: 'Total WBC Count', unit: 'cumm', refRange: '4000 - 11000' },
      { name: 'Platelet Count', unit: 'cumm', refRange: '150000 - 410000' },
    ],
  },
  {
    id: 'TST-GLU',
    name: 'Glucose Tests',
    mode: 'Grouped',
    parameters: [
      { name: 'Fasting Blood Sugar (FBS)', unit: 'mg/dL', refRange: '70 - 100' },
      { name: 'Post Prandial Blood Sugar (PPBS)', unit: 'mg/dL', refRange: '< 140' },
      { name: 'HbA1c', unit: '%', refRange: '< 5.7' },
    ],
  },
  {
    id: 'TST-URN',
    name: 'Urine Routine',
    mode: 'Grouped',
    parameters: [
      { name: 'Urine Sugar', unit: '-', refRange: 'Nil' },
      { name: 'Urine Albumin', unit: '-', refRange: 'Nil' },
      { name: 'Pus Cells', unit: '/hpf', refRange: '0 - 5' },
    ],
  },
  {
    id: 'TST-CRP',
    name: 'CRP',
    mode: 'Individual',
    parameters: [{ name: 'C-Reactive Protein (CRP)', unit: 'mg/L', refRange: '< 6.0' }],
  },
  {
    id: 'TST-LFT',
    name: 'Liver Function Tests',
    mode: 'Grouped',
    parameters: [
      { name: 'Total Bilirubin', unit: 'mg/dL', refRange: '0.2 - 1.2' },
      { name: 'SGOT (AST)', unit: 'U/L', refRange: '10 - 40' },
      { name: 'SGPT (ALT)', unit: 'U/L', refRange: '7 - 56' },
    ],
  },
  {
    id: 'TST-RFT',
    name: 'Renal Function Tests',
    mode: 'Grouped',
    parameters: [
      { name: 'Serum Creatinine', unit: 'mg/dL', refRange: '0.7 - 1.3' },
      { name: 'Blood Urea', unit: 'mg/dL', refRange: '15 - 40' },
    ],
  },
  {
    id: 'TST-LIP',
    name: 'Lipid Profile',
    mode: 'Grouped',
    parameters: [
      { name: 'Total Cholesterol', unit: 'mg/dL', refRange: '< 200' },
      { name: 'Triglycerides', unit: 'mg/dL', refRange: '< 150' },
      { name: 'HDL Cholesterol', unit: 'mg/dL', refRange: '> 40' },
      { name: 'LDL Cholesterol', unit: 'mg/dL', refRange: '< 100' },
    ],
  },
  {
    id: 'TST-ELC',
    name: 'Electrolytes',
    mode: 'Grouped',
    parameters: [
      { name: 'Sodium (Na+)', unit: 'mEq/L', refRange: '135 - 145' },
      { name: 'Potassium (K+)', unit: 'mEq/L', refRange: '3.5 - 5.1' },
      { name: 'Chloride (Cl-)', unit: 'mEq/L', refRange: '98 - 107' },
    ],
  },
];
