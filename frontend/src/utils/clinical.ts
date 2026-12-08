import { BillRecord, EPrescription, LabReport, Patient, Role, StaffMember, VisitEntry } from '../types/eopd';

export function computeBmi(weightKg: number, heightCm: number): { bmi: number; category: string } {
  if (!weightKg || !heightCm || heightCm <= 0) {
    return { bmi: 0, category: '-' };
  }
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  // WHO Asia-Pacific / Indian consensus cutoffs (MoHFW / ICMR)
  let category = 'Normal';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi < 23.0) category = 'Normal';
  else if (bmi < 25.0) category = 'Overweight';
  else category = 'Obese';
  return { bmi, category };
}

/**
 * Indian Retail Pharmacy GST Calculation (MRP-inclusive):
 * - Selling price per unit is capped at MRP (if MRP > 0).
 * - GST is back-calculated from the inclusive net amount and split equally into CGST + SGST.
 */
export function calcIndianGstLine(
  perUnitPrice: number,
  mrp: number,
  billableCount: number,
  discount: number,
  gstPercent: number
): {
  effectiveUnitPrice: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  amount: number;
} {
  const effectiveUnitPrice = mrp > 0 ? Math.min(perUnitPrice || mrp, mrp) : perUnitPrice;
  const gross = effectiveUnitPrice * billableCount;
  const amount = Number(Math.max(0, gross - discount).toFixed(2));
  const taxableAmount = Number((amount / (1 + (gstPercent || 0) / 100)).toFixed(2));
  const totalGst = Number((amount - taxableAmount).toFixed(2));
  const cgstAmount = Number((totalGst / 2).toFixed(2));
  const sgstAmount = Number((totalGst - cgstAmount).toFixed(2));
  return { effectiveUnitPrice, taxableAmount, cgstAmount, sgstAmount, amount };
}

export interface PatientClinicalInsights {
  confirmedDiagnoses: { date: string; diagnosis: string; doctor: string; prescriptionId: string }[];
  predictedFocus: string[];
  recurringSymptoms: { symptom: string; dates: string[]; count: number }[];
  vitalFlags: string[];
  abnormalLabs: { testName: string; parameter: string; value: string; flag: string }[];
}

const TRACKED_SYMPTOMS = [
  'fever',
  'cough',
  'cold',
  'throat',
  'breath',
  'chest',
  'headache',
  'acidity',
  'gastric',
  'pain',
  'vomiting',
  'diarrhea',
  'weakness',
  'dizziness',
  'infection',
  'rash',
];

export function isLabFeePaidForReport(report: LabReport, bills: BillRecord[]): boolean {
  const targetTest = report.testName.trim().toLowerCase();
  return bills.some((b) => {
    const declined = (b.declinedLabTests || []).some((t) => t.trim().toLowerCase() === targetTest);
    if (declined) return false;
    if (Boolean(report.prescriptionId) && b.prescriptionId === report.prescriptionId) {
      return true;
    }
    return (
      Boolean(report.patientMrn) &&
      b.patientMrn === report.patientMrn &&
      b.items.some(
        (it) =>
          it.category === 'Lab Test' &&
          (it.brandName || it.productName || '').trim().toLowerCase() === targetTest
      )
    );
  });
}

export function isLabReportReady(status?: LabReport['status'] | string): boolean {
  return status === 'Reported' || status === 'Completed' || status === 'Printed';
}

export function formatLabStatusLabel(status?: LabReport['status'] | string): string {
  if (!status) return '-';
  if (status === 'Printed' || status === 'Completed') return 'Completed';
  return String(status).replace(/_/g, ' ');
}

export function formatShortClinicalDate(iso?: string): string {
  if (!iso) return '-';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatClinicalDateTime(iso?: string): string {
  if (!iso) return '-';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export interface ActorIdentity {
  role: Role;
  username: string;
  name: string;
  staffId?: string;
  phoneNumber?: string;
}

export interface OwnershipFields {
  createdByUsername?: string;
  createdByName?: string;
  updatedByUsername?: string;
  updatedByName?: string;
}

export function normalizeActorKey(val?: string): string {
  return String(val || '').trim().toLowerCase();
}

function actorKeysMatch(a?: string, b?: string): boolean {
  const ka = normalizeActorKey(a);
  const kb = normalizeActorKey(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  const da = ka.replace(/[^0-9]/g, '');
  const db = kb.replace(/[^0-9]/g, '');
  if (da.length >= 10 && db.length >= 10) {
    return da.slice(-10) === db.slice(-10);
  }
  return false;
}

/**
 * Only the creator (or first updater on legacy unowned records) can edit a record.
 * Other doctors/users have read-only access.
 */
export function canActorEditRecord(
  actor: ActorIdentity | null | undefined,
  record: OwnershipFields | null | undefined
): boolean {
  if (!actor || actor.role === 'PATIENT' || !record) return false;
  const owner = record.createdByUsername || record.updatedByUsername;
  if (!owner) return true;
  return actorKeysMatch(actor.username, owner) || actorKeysMatch(actor.phoneNumber, owner);
}

export function getLoggedInDoctor(
  actor: ActorIdentity | null | undefined,
  staff: StaffMember[]
): StaffMember | undefined {
  if (!actor || actor.role !== 'DOCTOR') return undefined;
  const doctors = staff.filter((s) => s.role === 'DOCTOR');
  return (
    doctors.find((d) => actor.staffId && d.id === actor.staffId) ||
    doctors.find((d) => d.loginUsername && actorKeysMatch(d.loginUsername, actor.username)) ||
    doctors.find((d) => d.phoneNumber && actorKeysMatch(d.phoneNumber, actor.username)) ||
    doctors.find((d) => normalizeActorKey(d.name) === normalizeActorKey(actor.name))
  );
}

export function getLatestPatientVisit(
  patientMrn: string,
  allVisits: VisitEntry[]
): VisitEntry | undefined {
  const list = allVisits
    .filter((v) => v.patientMrn === patientMrn)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return list[0];
}

/**
 * Enforces that ONLY the currently assigned doctor can attend a visit/patient.
 * If the patient came again and was assigned to Doctor 2 on their latest visit,
 * Doctor 1 can no longer attend that patient.
 */
export function canDoctorAttendVisit(
  actor: ActorIdentity | null | undefined,
  staff: StaffMember[],
  visit: VisitEntry | null | undefined,
  allVisits: VisitEntry[]
): { allowed: boolean; reason?: string; assignedDoctor?: StaffMember } {
  if (!visit) {
    return { allowed: false, reason: 'Select a patient visit first.' };
  }
  const assignedDoctor = staff.find((s) => s.id === visit.assignedDoctorId);
  if (!actor || actor.role !== 'DOCTOR') {
    return {
      allowed: false,
      assignedDoctor,
      reason: `Assigned to ${assignedDoctor?.name || visit.assignedDoctorId || 'a Doctor'}. Only the assigned Doctor can attend.`,
    };
  }
  const currentDoctor = getLoggedInDoctor(actor, staff);
  if (!currentDoctor) {
    return {
      allowed: false,
      assignedDoctor,
      reason: 'Could not verify your Doctor profile in staff directory.',
    };
  }
  if (visit.assignedDoctorId !== currentDoctor.id) {
    return {
      allowed: false,
      assignedDoctor,
      reason: `Assigned to ${assignedDoctor?.name || visit.assignedDoctorId}. Only the assigned doctor can attend this visit.`,
    };
  }
  const latest = getLatestPatientVisit(visit.patientMrn, allVisits);
  if (latest && latest.id !== visit.id && latest.assignedDoctorId !== currentDoctor.id) {
    const latestDoc = staff.find((s) => s.id === latest.assignedDoctorId);
    return {
      allowed: false,
      assignedDoctor: latestDoc || assignedDoctor,
      reason: `Patient's latest visit (${formatShortClinicalDate(latest.createdAt)}) is assigned to ${
        latestDoc?.name || latest.assignedDoctorId
      }. Previous doctors cannot attend after reassignment.`,
    };
  }
  return { allowed: true, assignedDoctor };
}

export function isVisitAttended(visit?: VisitEntry, _prescriptions: EPrescription[] = []): boolean {
  return Boolean(visit?.attended);
}

/**
 * Derives longitudinal diagnosis summary and non-prescriptive rule-based clinical predictions
 * strictly from a patient's recorded visits, vitals, prescriptions, chronic diseases, and labs.
 */
export function buildPatientClinicalInsights(
  patient: Patient,
  visits: VisitEntry[],
  prescriptions: EPrescription[],
  labReports: LabReport[]
): PatientClinicalInsights {
  const sortedVisits = [...visits].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const sortedRx = [...prescriptions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const confirmedDiagnoses = sortedRx
    .filter((rx) => rx.diagnosis && rx.diagnosis.trim())
    .map((rx) => ({
      date: formatShortClinicalDate(rx.createdAt),
      diagnosis: rx.diagnosis.trim(),
      doctor: rx.referredBy || 'Attending Doctor',
      prescriptionId: rx.id,
    }));

  // Track recurring complaints across visits (e.g., fever on Aug 17 and Aug 19)
  const symptomDates = new Map<string, string[]>();
  for (const v of sortedVisits) {
    const text = (v.complaints || '').toLowerCase();
    const dateLabel = formatShortClinicalDate(v.createdAt);
    for (const kw of TRACKED_SYMPTOMS) {
      if (text.includes(kw)) {
        const list = symptomDates.get(kw) || [];
        list.push(dateLabel);
        symptomDates.set(kw, list);
      }
    }
  }

  const recurringSymptoms = Array.from(symptomDates.entries())
    .filter(([, dates]) => dates.length >= 2)
    .map(([symptom, dates]) => ({
      symptom: symptom.charAt(0).toUpperCase() + symptom.slice(1),
      dates,
      count: dates.length,
    }));

  const vitalFlags: string[] = [];
  const latestVisit = sortedVisits[0];
  if (latestVisit) {
    const [sysStr, diaStr] = (latestVisit.bp || '').split('/');
    const systolic = Number(sysStr) || 0;
    const diastolic = Number(diaStr) || 0;
    if (latestVisit.tempF >= 100.4) {
      vitalFlags.push(`Latest Temp ${latestVisit.tempF}°F (Febrile on ${formatShortClinicalDate(latestVisit.createdAt)})`);
    }
    if (latestVisit.spo2 > 0 && latestVisit.spo2 < 94) {
      vitalFlags.push(`Low SpO2 ${latestVisit.spo2}% on ${formatShortClinicalDate(latestVisit.createdAt)}`);
    }
    if (latestVisit.pr > 110) {
      vitalFlags.push(`Elevated Pulse ${latestVisit.pr} bpm on ${formatShortClinicalDate(latestVisit.createdAt)}`);
    }
    if (systolic >= 140 || diastolic >= 90) {
      vitalFlags.push(`Elevated BP ${latestVisit.bp} mmHg on ${formatShortClinicalDate(latestVisit.createdAt)}`);
    }
  }

  const abnormalLabs: PatientClinicalInsights['abnormalLabs'] = [];
  for (const rep of labReports) {
    for (const row of rep.results || []) {
      if (row.flag && row.flag !== 'Normal') {
        abnormalLabs.push({
          testName: rep.testName,
          parameter: row.parameter,
          value: `${row.value} ${row.unit || ''}`.trim(),
          flag: row.flag,
        });
      }
    }
  }

  const predictedFocus: string[] = [];
  const allComplaints = sortedVisits.map((v) => v.complaints.toLowerCase()).join(' ');
  const hasFever = allComplaints.includes('fever') || sortedVisits.some((v) => v.tempF >= 100.4);
  const feverDates = symptomDates.get('fever') || [];

  if (feverDates.length >= 2) {
    predictedFocus.push(
      `Persistent / Recurrent Febrile Illness (${feverDates.length} visits: ${feverDates.join(', ')}) — review prior antipyretics/antibiotics & order CBC / Malaria / Dengue / Typhoid workup if unresolved`
    );
  } else if (hasFever) {
    predictedFocus.push('Acute Febrile Illness — evaluate viral vs. bacterial etiology and monitor temperature curve');
  }

  if (allComplaints.includes('cough') || allComplaints.includes('cold') || allComplaints.includes('throat') || (latestVisit && latestVisit.spo2 > 0 && latestVisit.spo2 < 94)) {
    predictedFocus.push('Respiratory Tract Involvement — correlate cough/throat complaints with SpO2 & chest auscultation');
  }

  if (allComplaints.includes('acidity') || allComplaints.includes('gastric') || allComplaints.includes('vomiting') || allComplaints.includes('diarrhea')) {
    predictedFocus.push('Gastrointestinal / Acid-Peptic Involvement — review prior GI medications & hydration status');
  }

  const activeChronic = patient.diseaseHistory.filter((d) => d.active);
  if (activeChronic.length > 0) {
    predictedFocus.push(
      `Active Chronic Conditions (${activeChronic.map((d) => d.disease).join(', ')}) — check drug interactions and baseline control`
    );
  }

  if (predictedFocus.length === 0 && confirmedDiagnoses.length > 0) {
    predictedFocus.push(`Follow-up for previously documented diagnosis: ${confirmedDiagnoses[0].diagnosis}`);
  }

  return {
    confirmedDiagnoses,
    predictedFocus,
    recurringSymptoms,
    vitalFlags,
    abnormalLabs,
  };
}
