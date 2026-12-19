export type Role = 'ADMIN' | 'DOCTOR' | 'NURSE' | 'LAB_TECH' | 'PHARMACIST' | 'PATIENT';

/**
 * Exact 25 pages from `Pages List` on Page 2 (`Workflow`) of E_OPD_ATTRIBUTES_FLOWCHART.drawio
 */
export type PageId =
  | 'Signup_Login'
  | 'Clinic_Registration_Form'
  | 'Approval_Pending_Page'
  | 'Clinic_Profile_Page'
  | 'Inventory_Page'
  | 'Settings_Page'
  | 'Admin_Dashboard_Page'
  | 'Doctor_Signup_page'
  | 'Nurse/Staff_Signup_page'
  | 'New_Patient_Signup_page'
  | 'Existing_Patient_Details_page'
  | 'Patient_Vitals_page'
  | 'Patient_Triage_page'
  | 'Prescribed_Patients_Page'
  | 'Pharmacist_Signup_page'
  | 'Lab_Technician_Signup_page'
  | 'Doctor_Profile_Page'
  | 'Nurse_Profile_Page'
  | 'Lab_Technician_Profile_Page'
  | 'Pharmacist_Profile_Page'
  | 'Admin_Signup_page'
  | 'Admin_Profile_Page'
  | 'E_Prescription_Generation'
  | 'E_Prescription_View'
  | 'Billing_Page'
  | 'Lab_Report_Entry_Page'
  | 'Lab_Report_Create_Page'
  | 'Lab_Report_Print_Page'
  | 'Patient_Login_Page'
  | 'Patient_Portal_Page'
  | 'Patient_Records_Page'
  | 'Patient_Reports_Page'
  | 'Patient_Bills_Page'
  | 'Activity_Log_Page'
  | 'Discharge_Summary_Page'
  | 'Clinical_Notes_Page';

export interface ClinicRegistration {
  id: string;
  registrationType: 'Self Registration' | 'Clinic';
  name: string;
  establishmentName: string;
  establishmentRegNumber: string;
  facilityRequired: string;
  bioWasteOpted: boolean;
  disposalFacilitatorName: string;
  hasPharmacy: boolean;
  hasLab: boolean;
  staffCounts: {
    nurses: number;
    pharmacists: number;
    labTechs: number;
    otherStaff: number;
  };
  doctorCount: number;
  doctorNames?: string[];
  pharmacyDIN: string;
  gstin: string;
  bedCount: number;
  address: string;
  contactNumber: string;
  inventoryCategories?: Record<string, string[]>;
  approvalStatus: 'Pending' | 'Approved';
  submittedAt: string;
}

export interface StaffMember {
  id: string;
  role: Exclude<Role, 'PATIENT'>;
  name: string;
  dob?: string;
  age: number;
  sex: 'Male' | 'Female' | 'Other';
  degree: string;
  degreeCertificateName: string;
  degreeCertificateUrl?: string;
  phoneNumber: string;
  email?: string;
  // Doctor-specific attributes
  registrationNumber?: string;
  clinicTimings?: string;
  ePrescriptionService?: boolean;
  // Nurse / Lab Tech / Pharmacist-specific attributes
  experienceYears?: string;
  experienceCertificateName?: string;
  experienceCertificateUrl?: string;
  // Admin verification & consent workflow
  verified: boolean;
  credentialsCreated: boolean;
  credentialsShared: boolean;
  loginUsername?: string;
  consentSigned: boolean;
  consentSignedAt?: string;
}

export interface DiseaseHistoryEntry {
  disease: string;
  medications: string;
  active: boolean;
}

export interface Patient {
  mrn: string;
  name: string;
  dob?: string;
  age: number;
  sex: 'Male' | 'Female' | 'Other';
  address: string;
  govIdOptional: string;
  phoneNumber: string;
  heightCm: number;
  weightKg: number;
  differentlyAbled: boolean;
  allergies: string;
  diseaseHistory: DiseaseHistoryEntry[];
  createdAt: string;
  createdByUsername?: string;
  createdByName?: string;
  createdByRole?: Role;
  updatedByUsername?: string;
  updatedByName?: string;
  updatedByRole?: Role;
}

export type VisitStage =
  | 'Registered'
  | 'Vitals_Recorded'
  | 'Triaged'
  | 'Waiting_List'
  | 'Doctor_Visit'
  | 'Surgical_Intervention'
  | 'Lab_Requested'
  | 'Pharmacy_Billing'
  | 'Completed';

export interface VisitEntry {
  id: string;
  patientMrn: string;
  tempF: number;
  spo2: number;
  pr: number;
  bp: string;
  weightKg: number;
  heightCm: number;
  complaints: string;
  triagePriority: 'Normal' | 'Priority' | 'Urgent';
  triageCriteria: string;
  stage: VisitStage;
  assignedDoctorId: string;
  attended?: boolean;
  attendedAt?: string;
  attendedByDoctorId?: string;
  attendedByDoctorName?: string;
  createdAt: string;
  createdByUsername?: string;
  createdByName?: string;
  createdByRole?: Role;
  updatedByUsername?: string;
  updatedByName?: string;
  updatedByRole?: Role;
}

export type InventoryCategory = string;

export interface InventoryItem {
  id: string;
  category: InventoryCategory;
  subCategory: string;
  genericName: string;
  brandName: string;
  batchNo: string;
  expiryDate?: string;
  hsnCode?: string;
  scheduleType?: 'OTC' | 'H' | 'H1' | 'X';
  units: string;
  perStripCount: number;
  stripsCount: number;
  stockQuantity: number;
  reorderLevel: number;
  perUnitPrice: number;
  mrp: number;
  gstPercent: number;
  source: 'Manual' | 'Excel';
}

export interface PrescriptionMedicineRow {
  inventoryId: string;
  formType: 'Tablet' | 'Syrup' | 'Capsule' | 'Inhaler' | 'Injection' | 'Drops' | 'Ointment';
  drugName: string;
  strength: string;
  durationDays: number;
  dietPreference: 'Before food' | 'After food';
  dosage: {
    morning: string;
    afternoon: string;
    evening: string;
    night: string;
  };
  specialOrders: string;
  totalUnits: number;
}

export interface EPrescription {
  id: string;
  visitId: string;
  patientMrn: string;
  doctorId: string;
  referredBy: string;
  complaints: string;
  clinicalFindings: string;
  diagnosis: string;
  notes: string;
  proceduresConducted: string;
  surgicalIntervention: boolean;
  items: PrescriptionMedicineRow[];
  labTestsRequested: string[];
  labTestMode: 'Grouped' | 'Individual';
  advice: string;
  followUpDate: string;
  createdAt: string;
  createdByUsername?: string;
  createdByName?: string;
  createdByRole?: Role;
  updatedByUsername?: string;
  updatedByName?: string;
  updatedByRole?: Role;
}

export interface LabTestParameter {
  name: string;
  unit: string;
  refRange: string;
}

export interface LabTestCatalogItem {
  id: string;
  name: string;
  mode: 'Grouped' | 'Individual';
  parameters: LabTestParameter[];
}

export interface LabResultRow {
  parameter: string;
  value: string;
  flag: 'Normal' | 'Low' | 'High' | 'Borderline';
  refRange: string;
  unit: string;
}

export interface LabReport {
  id: string;
  prescriptionId: string;
  visitId: string;
  patientMrn: string;
  barcode: string;
  referredByDoctor: string;
  sampleCollectedTime: string;
  reportedTime: string;
  printedTime: string;
  instrumentName: string;
  labName: string;
  labLogoDataUrl?: string;
  labAddress: string;
  labPhone: string;
  otherHeaders?: string;
  testMode: 'Grouped' | 'Individual';
  testName: string;
  results: LabResultRow[];
  interpretations: string;
  mltName: string;
  doctorName: string;
  status: 'Requested' | 'Sample_Collected' | 'Reported' | 'Completed' | 'Printed';
  createdByUsername?: string;
  createdByName?: string;
  updatedByUsername?: string;
  updatedByName?: string;
}

export interface BillLineItem {
  inventoryId: string;
  batchNo: string;
  expiryDate?: string;
  hsnCode?: string;
  scheduleType?: 'OTC' | 'H' | 'H1' | 'X';
  productName: string;
  brandName: string;
  category: string;
  units: string;
  perUnitPrice: number;
  prescribedCount?: number;
  billableCount: number;
  mrp: number;
  discount: number;
  gstPercent: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  amount: number;
}

export interface BillRecord {
  saleId: string;
  billType: 'E-Prescription' | 'Proprietary';
  prescriptionId?: string;
  patientMrn?: string;
  patientName?: string;
  items: BillLineItem[];
  previousBalance: number;
  totalAmount: number;
  paymentMode: 'Cash' | 'UPI';
  declinedLabTests?: string[];
  createdAt: string;
}

export interface AlertDialogue {
  id: string;
  type: 'Warning' | 'Alert';
  title: string;
  message: string;
  roleColor: Role;
  targetStaffId?: string;
  targetUsername?: string;
  targetName?: string;
  pageLink?: PageId;
  timestamp: string;
  acknowledged: boolean;
}

export interface AuditLogEntry {
  id: number;
  actor_username: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  ip_address: string;
  created_at: string;
}

export type DischargeTemplateId =
  | 'NABH_6TH_ED'
  | 'STANDARD_PLAIN'
  | 'SURGICAL_POSTOP'
  | 'MATERNITY_NEONATAL'
  | 'DAYCARE_SHORT_STAY'
  | 'EMERGENCY_ICU';

export type DischargeType =
  | 'Routine / Planned'
  | 'LAMA / DAMA'
  | 'Referred / Transferred'
  | 'Death Summary';

export interface DischargeVitals {
  tempF: string;
  pulse: string;
  bp: string;
  rr: string;
  spo2: string;
  oxygenSupport?: string;
  painScore?: string;
}

export interface DischargeInvestigationRow {
  date: string;
  modality: string;
  keyFindings: string;
  remarks: string;
}

export interface DischargeMedicationRow {
  genericBrandName: string;
  strength: string;
  route: string;
  frequencyTiming: string;
  duration: string;
  instructions: string;
}

export interface DischargeSurgicalDetails {
  surgeryDateTime: string;
  anatomicalSite: string;
  surgeonName: string;
  anesthetistName: string;
  anesthesiaType: string;
  intraOpFindings: string;
  implantName: string;
  implantSerialNo: string;
  histopathologySent: string;
}

export interface DischargeMaternityDetails {
  obstetricHistory: string;
  gestationWeeks: string;
  deliveryMode: string;
  deliveryIndication: string;
  deliveryDateTime: string;
  placentaStatus: string;
  perinealTear: string;
  babySex: string;
  birthWeightKg: string;
  apgar1Min: string;
  apgar5Min: string;
  resuscitationRequired: string;
  breastfeedingInitiatedHours: string;
  congenitalAnomalies: string;
}

export interface DischargeDaycareDetails {
  unitType: string;
  timeIn: string;
  timeOut: string;
  sessionSpecifics: string;
  postProcedureRecovery: string;
}

export interface DischargeEmergencyIcuDetails {
  arrivalMode: string;
  triageCategory: string;
  gcsScore: string;
  stabilizationMeasures: string;
  systemWiseCourse: string;
}

export interface DischargeSummary {
  id: string;
  templateId: DischargeTemplateId;
  patientMrn: string;
  visitId?: string;
  prescriptionId?: string;
  docControlNo: string;
  ipdNo: string;
  abhaNumber: string;
  bloodGroup: string;
  wardBedNo: string;
  mlcStatus: 'Non-MLC' | 'MLC';
  mlcNo: string;
  payerTpa: string;
  preAuthPolicyId: string;
  admissionDateTime: string;
  dischargeDateTime: string;
  dischargeType: DischargeType;
  treatingDoctorId: string;
  treatingDoctorName: string;
  treatingDoctorRegNo: string;
  department: string;
  allergiesStatus: 'NKDA' | 'Yes';
  allergiesDetails: string;
  provisionalDiagnosis: string;
  finalDiagnosis: string;
  icd10Code: string;
  presentingComplaints: string;
  pastHistory: string;
  admissionExamFindings: string;
  admissionVitals: DischargeVitals;
  investigations: DischargeInvestigationRow[];
  proceduresPerformed: string;
  hospitalCourse: string;
  surgicalDetails?: DischargeSurgicalDetails;
  maternityDetails?: DischargeMaternityDetails;
  daycareDetails?: DischargeDaycareDetails;
  emergencyIcuDetails?: DischargeEmergencyIcuDetails;
  clinicalStatus: 'Afebrile & Hemodynamically Stable' | 'Improved' | 'Unchanged' | 'Critical';
  mobilityStatus: 'Independent' | 'Assisted' | 'Bedbound';
  dischargeVitals: DischargeVitals;
  medications: DischargeMedicationRow[];
  stoppedHomeMeds: string;
  dietLifestyleAdvice: string;
  activityWoundCare: string;
  redFlagSigns: string;
  followUpDateTime: string;
  followUpDepartmentHelpline: string;
  documentsHandedOver: {
    originalSummary: boolean;
    labReports: boolean;
    implantCard: boolean;
    finalBill: boolean;
  };
  preparedByName: string;
  preparedByRegNo: string;
  verifiedByName: string;
  verifiedByRegNo: string;
  status: 'Draft' | 'Generated' | 'Approved';
  createdAt: string;
  createdByUsername?: string;
  createdByName?: string;
  createdByRole?: Role;
  updatedByUsername?: string;
  updatedByName?: string;
  updatedByRole?: Role;
}

export type ClinicalNoteType =
  | 'DOCTOR_PROGRESS'
  | 'NURSE_FOLLOWUP'
  | 'VITALS_CHECK'
  | 'MEDICATION_ADMIN'
  | 'WOUND_DRESSING'
  | 'HANDOVER';

export interface ClinicalNoteVitals {
  tempF?: number;
  pulse?: number;
  bp?: string;
  rr?: number;
  spo2?: number;
  painScore?: number;
}

export interface ClinicalNoteEntry {
  id: string;
  patientMrn: string;
  visitId?: string;
  noteType: ClinicalNoteType;
  occurredAt: string;
  followUpStatus?: 'Stable' | 'Improving' | 'Needs Attention' | 'Critical';
  vitals?: ClinicalNoteVitals;
  subjective?: string;
  objective?: string;
  assessment?: string;
  plan?: string;
  noteText: string;
  nextReviewAt?: string;
  taggedNurseId?: string;
  taggedNurseName?: string;
  taggedNurseUsername?: string;
  createdAt: string;
  createdByUsername?: string;
  createdByName?: string;
  createdByRole?: Role;
  updatedByUsername?: string;
  updatedByName?: string;
  updatedByRole?: Role;
}
