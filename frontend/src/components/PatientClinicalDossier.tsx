import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Edit3,
  FileText,
  FlaskConical,
  HeartPulse,
  Pill,
  Printer,
  Receipt,
  Stethoscope,
} from './Icons';
import { useEopd } from '../context/EopdContext';
import { isPageAllowedForRole } from '../data/rbac';
import { CenterModal } from './CenterModal';
import { useConfirm } from './ConfirmDialog';
import { Patient } from '../types/eopd';
import {
  buildPatientClinicalInsights,
  canActorEditRecord,
  canDoctorAttendVisit,
  computeBmi,
  formatClinicalDateTime,
  formatLabStatusLabel,
  formatShortClinicalDate,
  isLabReportReady,
} from '../utils/clinical';

interface PatientClinicalDossierProps {
  patient: Patient;
  editable: boolean;
  onEditPatient: (patient: Patient) => void;
}

type HistoryTab = 'ALL' | 'HISTORY' | 'VISITS' | 'MEDICINES' | 'LABS' | 'BILLS';

const subCardStyle: React.CSSProperties = {
  background: 'var(--bg-muted)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 8,
  padding: '8px 10px',
  fontSize: 12.5,
};

const outlinedCardStyle: React.CSSProperties = {
  background: '#ffffff',
  border: '1px solid var(--border-subtle)',
  borderRadius: 8,
  padding: '10px 12px',
  fontSize: 12.5,
};

export const PatientClinicalDossier: React.FC<PatientClinicalDossierProps> = ({
  patient,
  editable,
  onEditPatient,
}) => {
  const {
    loggedInUser,
    currentRole,
    staff,
    visits,
    prescriptions,
    labReports,
    bills,
    updatePatient,
    setSelectedPatientMrn,
    setSelectedVisitId,
    setSelectedPrescriptionId,
    setSelectedLabReportId,
    navigate,
  } = useEopd();

  const [activeTab, setActiveTab] = useState<HistoryTab>('ALL');
  const [selectedVisitCardId, setSelectedVisitCardId] = useState<string | null>(null);
  const [selectedLabCardId, setSelectedLabCardId] = useState<string | null>(null);
  const [selectedBillCardId, setSelectedBillCardId] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState(patient.phoneNumber);
  const confirm = useConfirm();

  useEffect(() => {
    setSelectedVisitCardId(null);
    setSelectedLabCardId(null);
    setSelectedBillCardId(null);
    setPhoneDraft(patient.phoneNumber);
  }, [patient.mrn, patient.phoneNumber]);

  const canOpenVitals = isPageAllowedForRole(currentRole, 'Patient_Vitals_page');
  const canOpenTriage = isPageAllowedForRole(currentRole, 'Patient_Triage_page');
  const canOpenRxCreate = isPageAllowedForRole(currentRole, 'E_Prescription_Generation');
  const canOpenRxView = isPageAllowedForRole(currentRole, 'E_Prescription_View');
  const canOpenLabPrint = isPageAllowedForRole(currentRole, 'Lab_Report_Print_Page');

  // Strict creator-only edit ownership on Patient Profile
  const canEditThisPatient = editable && canActorEditRecord(loggedInUser, patient);
  const recordOwnerLabel =
    patient.createdByName || patient.createdByUsername || patient.updatedByName || patient.updatedByUsername || '';

  const patientVisits = useMemo(
    () =>
      visits
        .filter((v) => v.patientMrn === patient.mrn)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [visits, patient.mrn]
  );

  const patientRx = useMemo(
    () =>
      prescriptions
        .filter((r) => r.patientMrn === patient.mrn)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [prescriptions, patient.mrn]
  );

  const patientLabs = useMemo(
    () =>
      labReports
        .filter((l) => l.patientMrn === patient.mrn)
        .sort(
          (a, b) =>
            new Date(b.reportedTime || b.sampleCollectedTime || 0).getTime() -
            new Date(a.reportedTime || a.sampleCollectedTime || 0).getTime()
        ),
    [labReports, patient.mrn]
  );

  const patientBills = useMemo(() => {
    const rxIds = new Set(patientRx.map((r) => r.id));
    return bills
      .filter(
        (b) =>
          b.patientMrn === patient.mrn ||
          (b.prescriptionId && rxIds.has(b.prescriptionId)) ||
          (!b.patientMrn &&
            b.patientName &&
            b.patientName.trim().toLowerCase() === patient.name.trim().toLowerCase())
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [bills, patient.mrn, patient.name, patientRx]);

  const insights = useMemo(
    () => buildPatientClinicalInsights(patient, patientVisits, patientRx, patientLabs),
    [patient, patientVisits, patientRx, patientLabs]
  );

  const allMedicineHistory = useMemo(() => {
    const rows: {
      key: string;
      dateIso: string;
      dateLabel: string;
      source: 'Prescribed (E-Rx)' | 'Dispensed (Pharmacy Bill)';
      medicineName: string;
      details: string;
      reason: string;
      attendedBy: string;
      prescriptionId?: string;
    }[] = [];

    for (const rx of patientRx) {
      const doc = staff.find((s) => s.id === rx.doctorId);
      const attendedBy = doc ? `${doc.name}${doc.degree ? ` (${doc.degree})` : ''}` : rx.referredBy || 'Doctor';
      const reason = [rx.diagnosis, rx.complaints].filter(Boolean).join(' · ') || '-';
      rx.items.forEach((item, idx) => {
        const dose = `${item.dosage.morning}-${item.dosage.afternoon}-${item.dosage.evening}-${item.dosage.night}`;
        rows.push({
          key: `rx-${rx.id}-${idx}`,
          dateIso: rx.createdAt,
          dateLabel: formatClinicalDateTime(rx.createdAt),
          source: 'Prescribed (E-Rx)',
          medicineName: `${item.drugName}${item.strength ? ` (${item.strength})` : ''}`,
          details: `${item.formType} · ${dose} · ${item.dietPreference} · ${item.durationDays}d · Qty ${item.totalUnits}${
            item.specialOrders ? ` · Note: ${item.specialOrders}` : ''
          }`,
          reason,
          attendedBy,
          prescriptionId: rx.id,
        });
      });
    }

    for (const bill of patientBills) {
      const linkedRx = bill.prescriptionId ? patientRx.find((r) => r.id === bill.prescriptionId) : undefined;
      bill.items.forEach((item, idx) => {
        rows.push({
          key: `bill-${bill.saleId}-${idx}`,
          dateIso: bill.createdAt,
          dateLabel: formatClinicalDateTime(bill.createdAt),
          source: 'Dispensed (Pharmacy Bill)',
          medicineName: `${item.brandName || item.productName}`,
          details: `Dispensed Qty: ${item.billableCount}${
            item.prescribedCount ? ` (Prescribed: ${item.prescribedCount})` : ''
          } · Batch ${item.batchNo} · ₹${item.amount.toFixed(2)} (${bill.paymentMode})`,
          reason: linkedRx?.diagnosis || linkedRx?.complaints || bill.billType,
          attendedBy: linkedRx?.referredBy || 'Pharmacist Counter',
          prescriptionId: linkedRx?.id,
        });
      });
    }

    return rows.sort((a, b) => new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime());
  }, [patientRx, patientBills, staff]);

  const bmi = computeBmi(patient.weightKg, patient.heightCm);
  const activeDiseases = patient.diseaseHistory.filter((d) => d.active);
  const totalSpend = patientBills.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
  const totalRxMedicines = patientRx.reduce((sum, r) => sum + r.items.length, 0);

  const latestVisit = patientVisits[0];
  const latestAssignedDoc = latestVisit ? staff.find((s) => s.id === latestVisit.assignedDoctorId) : undefined;
  const latestAttendance = canDoctorAttendVisit(loggedInUser, staff, latestVisit, visits);
  const modalLabReport = selectedLabCardId
    ? patientLabs.find((l) => l.id === selectedLabCardId) || null
    : null;

  const showHistory = activeTab === 'ALL' || activeTab === 'HISTORY';
  const showVisits = activeTab === 'ALL' || activeTab === 'VISITS';
  const showMedicines = activeTab === 'ALL' || activeTab === 'MEDICINES';
  const showLabs = activeTab === 'ALL' || activeTab === 'LABS';
  const showBills = activeTab === 'ALL' || activeTab === 'BILLS';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 1. Patient Profile Header + Card Grid */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-muted)', fontWeight: 700 }}>
                {patient.mrn}
              </span>
              <span className="badge">Registered {formatClinicalDateTime(patient.createdAt)}</span>
              {recordOwnerLabel && (
                <span className="badge">
                  {canEditThisPatient ? `Owner: ${recordOwnerLabel} (Editable)` : `Read Only · Created by ${recordOwnerLabel}`}
                </span>
              )}
            </div>
            <h3 style={{ margin: '4px 0 0', fontSize: 19 }}>{patient.name}</h3>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {canEditThisPatient && (
              <button type="button" className="btn btn-sm" onClick={() => onEditPatient({ ...patient })}>
                <Edit3 size={12} /> Edit Patient
              </button>
            )}
            {canOpenVitals && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  setSelectedPatientMrn(patient.mrn);
                  navigate('Patient_Vitals_page');
                }}
              >
                New Visit / Vitals <ArrowRight size={13} />
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
          <div style={subCardStyle}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Age / Sex / DOB</div>
            <strong style={{ display: 'block', marginTop: 2 }}>
              {patient.age} yrs · {patient.sex}
            </strong>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>DOB: {patient.dob || '-'}</div>
          </div>

          <div style={subCardStyle}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Phone Number</div>
            <strong style={{ display: 'block', marginTop: 2 }}>{patient.phoneNumber}</strong>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              Gov ID: {patient.govIdOptional || 'Not provided'}
            </div>
          </div>

          <div style={subCardStyle}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Body Metrics &amp; BMI</div>
            <strong style={{ display: 'block', marginTop: 2 }}>
              {bmi.bmi} kg/m² ({bmi.category})
            </strong>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              {patient.heightCm} cm · {patient.weightKg} kg
            </div>
          </div>

          <div style={subCardStyle}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Allergies &amp; Mobility</div>
            <div style={{ marginTop: 2 }}>
              {patient.allergies ? (
                <span className="badge flow-badge-ALERT">{patient.allergies}</span>
              ) : (
                <strong>No known allergies</strong>
              )}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
              Differently Abled: {patient.differentlyAbled ? 'Yes' : 'No'}
            </div>
          </div>

          <div style={subCardStyle}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Address</div>
            <strong style={{ display: 'block', marginTop: 2 }}>{patient.address || '-'}</strong>
          </div>

          <div style={subCardStyle}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Current Assigned Doctor</div>
            {latestVisit ? (
              <>
                <strong style={{ display: 'block', marginTop: 2 }}>
                  {latestAssignedDoc?.name || latestVisit.assignedDoctorId || 'Unassigned'}
                </strong>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Visit {latestVisit.id} ({formatClinicalDateTime(latestVisit.createdAt)})
                </div>
              </>
            ) : (
              <strong style={{ display: 'block', marginTop: 2 }}>No active visit</strong>
            )}
          </div>
        </div>

        {currentRole === 'DOCTOR' && latestVisit && !latestAttendance.allowed && (
          <div className="badge flow-badge-ALERT" style={{ padding: '8px 10px', marginTop: 10, whiteSpace: 'normal' }}>
            {latestAttendance.reason}
          </div>
        )}

        {canEditThisPatient && (
          <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div className="field" style={{ flex: '0 1 240px' }}>
              <label>Quick Update Phone</label>
              <input value={phoneDraft} onChange={(e) => setPhoneDraft(e.target.value)} />
            </div>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!phoneDraft.trim() || phoneDraft.trim() === patient.phoneNumber}
              onClick={async () => {
                const ok = await confirm({
                  title: 'Update Patient Phone',
                  message: `Update phone number for ${patient.name} to ${phoneDraft.trim()}?`,
                  confirmLabel: 'Confirm Update',
                  variant: 'primary',
                });
                if (!ok) return;
                updatePatient({ ...patient, phoneNumber: phoneDraft.trim() });
              }}
            >
              Update Phone
            </button>
          </div>
        )}
      </div>

      {/* 2. Summary KPI Cards */}
      <div className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>Clinic Visits</span>
          <strong style={{ fontSize: 22 }}>{patientVisits.length}</strong>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            {patientVisits[0] ? `Last: ${formatShortClinicalDate(patientVisits[0].createdAt)}` : 'No visits yet'}
          </span>
        </div>
        <div className="kpi-card">
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>E-Rx &amp; Medicines</span>
          <strong style={{ fontSize: 22 }}>
            {patientRx.length} / {totalRxMedicines}
          </strong>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Prescriptions / Medicine Items</span>
        </div>
        <div className="kpi-card">
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>Lab Reports</span>
          <strong style={{ fontSize: 22 }}>{patientLabs.length}</strong>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            {patientLabs.filter((l) => isLabReportReady(l.status)).length} Completed / Reported
          </span>
        </div>
        <div className="kpi-card">
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>Pharmacy Bills</span>
          <strong style={{ fontSize: 22 }}>₹{totalSpend.toFixed(2)}</strong>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{patientBills.length} Invoice(s)</span>
        </div>
      </div>

      {/* 3. Diagnosis Summary, Predicted Clinical Insights & Medical History Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14.5 }}>
            <Stethoscope size={15} /> Diagnosis History &amp; Diagnosis Prediction
          </strong>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Recorded Doctor Diagnoses ({insights.confirmedDiagnoses.length})
            </div>
            {insights.confirmedDiagnoses.length === 0 ? (
              <div style={subCardStyle}>No doctor diagnosis recorded yet.</div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
                {insights.confirmedDiagnoses.map((d) => (
                  <div key={d.prescriptionId} style={subCardStyle}>
                    <strong>{d.diagnosis}</strong>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {d.date} · {d.doctor}
                    </div>
                    <div style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                      {d.prescriptionId}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Diagnosis Prediction &amp; Clinical Pattern Cards
            </div>
            {insights.predictedFocus.length === 0 &&
            insights.vitalFlags.length === 0 &&
            insights.abnormalLabs.length === 0 ? (
              <div style={subCardStyle}>No recurring symptom patterns or abnormal flags detected.</div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
                {insights.predictedFocus.map((item, i) => (
                  <div key={`pf-${i}`} style={outlinedCardStyle}>
                    <span className="badge" style={{ marginBottom: 4 }}>Diagnosis Insight</span>
                    <div style={{ fontWeight: 600 }}>{item}</div>
                  </div>
                ))}
                {insights.vitalFlags.map((flag, i) => (
                  <div key={`vf-${i}`} style={outlinedCardStyle}>
                    <span className="badge flow-badge-ALERT" style={{ marginBottom: 4 }}>Vital Alert</span>
                    <div style={{ fontWeight: 600 }}>{flag}</div>
                  </div>
                ))}
                {insights.abnormalLabs.map((ab, i) => (
                  <div key={`lf-${i}`} style={outlinedCardStyle}>
                    <span className="badge flow-badge-ALERT" style={{ marginBottom: 4 }}>{ab.flag} Lab Flag</span>
                    <div style={{ fontWeight: 600 }}>
                      {ab.testName}: {ab.parameter} = {ab.value}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14.5 }}>
            <HeartPulse size={15} /> Medical &amp; Chronic Disease History Cards
          </strong>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
            {activeDiseases.length === 0 ? (
              <div style={subCardStyle}>No active chronic diseases recorded.</div>
            ) : (
              activeDiseases.map((d) => (
                <div key={d.disease} style={outlinedCardStyle}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong>{d.disease}</strong>
                    <span className="badge flow-badge-ALERT">Active</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                    Medication: {d.medications || 'None listed'}
                  </div>
                </div>
              ))
            )}
          </div>

          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            All Screened Conditions ({patient.diseaseHistory.length})
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 6 }}>
            {patient.diseaseHistory.map((d) => (
              <div key={d.disease} style={subCardStyle}>
                <div style={{ fontWeight: 600 }}>{d.disease}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Status: {d.active ? 'Active' : 'No'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Card View Filter Tabs */}
      <div className="filter-pills" style={{ marginBottom: 0 }}>
        {[
          { id: 'ALL' as const, label: `All Clinic Cards (${patientVisits.length + patientLabs.length + patientBills.length})` },
          { id: 'HISTORY' as const, label: `Complete History (${patientVisits.length})` },
          { id: 'VISITS' as const, label: `Visit Timeline (${patientVisits.length})` },
          { id: 'MEDICINES' as const, label: `Medicines Given (${allMedicineHistory.length})` },
          { id: 'LABS' as const, label: `Lab Reports (${patientLabs.length})` },
          { id: 'BILLS' as const, label: `Pharmacy & Bills (${patientBills.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`pill-btn ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 4B. Complete Hospital History Log (Visible to all Hospital Doctors & Staff) */}
      {showHistory && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <strong style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Stethoscope size={16} /> Complete Patient History — Visits, Doctors, Medicines &amp; Lab Timings ({patientVisits.length})
            </strong>
            <span className="badge">Visible to All Hospital Doctors</span>
          </div>
          {patientVisits.length === 0 ? (
            <div style={subCardStyle}>No visits recorded for {patient.name} yet.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Visit Time</th>
                    <th>Attended Doctor</th>
                    <th>Diagnosis &amp; Complaints</th>
                    <th>Medicines &amp; Rx Time</th>
                    <th>Lab Tests &amp; Timings</th>
                    <th>Billing &amp; Time</th>
                  </tr>
                </thead>
                <tbody>
                  {patientVisits.map((v) => {
                    const visitDoc = staff.find((s) => s.id === v.assignedDoctorId);
                    const linkedRxList = patientRx.filter((r) => r.visitId === v.id);
                    const linkedLabs = patientLabs.filter(
                      (l) => l.visitId === v.id || linkedRxList.some((r) => r.id === l.prescriptionId)
                    );
                    const linkedBills = patientBills.filter((b) =>
                      linkedRxList.some((r) => r.id === b.prescriptionId)
                    );
                    const doctorLabel = visitDoc?.name || linkedRxList[0]?.referredBy || v.assignedDoctorId || 'Unassigned';
                    return (
                      <tr key={`hist-${v.id}`}>
                        <td style={{ fontSize: 12 }}>
                          <strong>{formatClinicalDateTime(v.createdAt)}</strong>
                          <div style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                            {v.id} · {v.triagePriority}
                          </div>
                        </td>
                        <td style={{ fontSize: 12 }}>
                          <strong>{doctorLabel}</strong>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            Vitals: {v.createdByName || v.createdByUsername || 'Staff'}
                          </div>
                          {v.attendedAt && (
                            <div style={{ fontSize: 11, color: '#15803d', marginTop: 2 }}>
                              Attended: {formatClinicalDateTime(v.attendedAt)}
                            </div>
                          )}
                        </td>
                        <td style={{ fontSize: 12 }}>
                          <div>
                            <strong>{linkedRxList.map((r) => r.diagnosis).filter(Boolean).join(', ') || 'Pending'}</strong>
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{v.complaints || '-'}</div>
                        </td>
                        <td style={{ fontSize: 12 }}>
                          {linkedRxList.length > 0 ? (
                            linkedRxList.map((rx) => (
                              <div key={`hrx-${rx.id}`} style={{ marginBottom: 4 }}>
                                <div>
                                  {rx.items.map((it) => `${it.drugName} (${it.totalUnits})`).join(', ') || 'No medicines'}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                  {rx.id} · {formatClinicalDateTime(rx.createdAt)}
                                </div>
                              </div>
                            ))
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>-</span>
                          )}
                        </td>
                        <td style={{ fontSize: 12 }}>
                          {linkedLabs.length > 0 ? (
                            linkedLabs.map((lab) => (
                              <div key={`hlab-${lab.id}`} style={{ marginBottom: 4 }}>
                                <strong>{lab.testName}</strong> ({formatLabStatusLabel(lab.status)})
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                  {lab.sampleCollectedTime ? `Sample: ${formatClinicalDateTime(lab.sampleCollectedTime)}` : 'Sample: Pending'}
                                  {lab.reportedTime ? ` · Done: ${formatClinicalDateTime(lab.reportedTime)}` : ''}
                                </div>
                              </div>
                            ))
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>No labs</span>
                          )}
                        </td>
                        <td style={{ fontSize: 12 }}>
                          {linkedBills.length > 0 ? (
                            linkedBills.map((b) => (
                              <div key={`hbill-${b.saleId}`} style={{ marginBottom: 4 }}>
                                <span className="badge flow-badge-DOCTOR">Paid ₹{b.totalAmount.toFixed(2)}</span>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                                  {b.saleId} · {formatClinicalDateTime(b.createdAt)}
                                </div>
                              </div>
                            ))
                          ) : linkedRxList.length > 0 ? (
                            <span className="badge flow-badge-ALERT">Unpaid</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 5. Visit-by-Visit Encounter Cards */}
      {showVisits && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <strong style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Activity size={16} /> Clinic Visit Timeline Cards ({patientVisits.length})
          </strong>

          {patientVisits.length === 0 ? (
            <div className="card" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              No clinic visits recorded for {patient.name} yet.
            </div>
          ) : (
            patientVisits.map((v) => {
              const visitDoc = staff.find((s) => s.id === v.assignedDoctorId);
              const linkedRxList = patientRx.filter((r) => r.visitId === v.id);
              const linkedLabs = patientLabs.filter(
                (l) => l.visitId === v.id || linkedRxList.some((r) => r.id === l.prescriptionId)
              );
              const linkedBills = patientBills.filter((b) =>
                linkedRxList.some((r) => r.id === b.prescriptionId)
              );
              const labMltNames = Array.from(new Set(linkedLabs.map((l) => l.mltName).filter(Boolean)));
              const attendedDoctor = visitDoc
                ? `${visitDoc.name}${visitDoc.degree ? ` (${visitDoc.degree})` : ''}${
                    visitDoc.registrationNumber ? ` · Reg ${visitDoc.registrationNumber}` : ''
                  }`
                : linkedRxList[0]?.referredBy || 'Unassigned';
              const visitAttendance = canDoctorAttendVisit(loggedInUser, staff, v, visits);
              const primaryDiagnosis =
                linkedRxList.map((r) => r.diagnosis).filter(Boolean).join(', ') || 'Pending Diagnosis';
              const isCardSelected = selectedVisitCardId === v.id;

              return (
                <div
                  key={v.id}
                  className="card"
                  onClick={() => setSelectedVisitCardId(isCardSelected ? null : v.id)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    cursor: 'pointer',
                    border: isCardSelected ? '2px solid #0f172a' : '1px solid var(--border-subtle)',
                  }}
                >
                  {/* Summary Row (Shown First: Date, Doctor Attended, Diagnosis) */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 15 }}>{formatClinicalDateTime(v.createdAt)}</strong>
                      <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-muted)' }}>{v.id}</span>
                      <span className={`badge ${v.triagePriority === 'Urgent' ? 'flow-badge-ALERT' : ''}`}>
                        {v.triagePriority === 'Urgent' && <AlertTriangle size={11} />}
                        {v.triagePriority}
                      </span>
                      <span className="badge">{v.stage.replace(/_/g, ' ')}</span>
                    </div>
                    <span className="badge">
                      {isCardSelected ? 'Selected · Click to collapse' : 'Click card for full details'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 8 }}>
                    <div style={subCardStyle}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Visit Date &amp; Time</div>
                      <strong style={{ display: 'block', marginTop: 2 }}>{formatClinicalDateTime(v.createdAt)}</strong>
                    </div>
                    <div style={subCardStyle}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Attended By (Doctor)</div>
                      <strong style={{ display: 'block', marginTop: 2 }}>{attendedDoctor}</strong>
                      {v.attendedAt && (
                        <div style={{ fontSize: 11, color: '#15803d', marginTop: 2 }}>
                          Attended: {formatClinicalDateTime(v.attendedAt)}
                        </div>
                      )}
                    </div>
                    <div style={subCardStyle}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Diagnosis</div>
                      <strong style={{ display: 'block', marginTop: 2 }}>{primaryDiagnosis}</strong>
                    </div>
                  </div>

                  {/* Full Detailed View (Shown ONLY when this card is clicked / selected) */}
                  {isCardSelected && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                        paddingTop: 10,
                        borderTop: '1px solid var(--border-subtle)',
                        cursor: 'default',
                      }}
                    >
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end' }}>
                        {canOpenTriage && v.stage !== 'Completed' && (currentRole !== 'DOCTOR' || visitAttendance.allowed) && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              setSelectedVisitId(v.id);
                              navigate('Patient_Triage_page');
                            }}
                          >
                            Triage
                          </button>
                        )}
                        {canOpenRxCreate && (
                          visitAttendance.allowed ? (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => {
                                setSelectedPatientMrn(patient.mrn);
                                setSelectedVisitId(v.id);
                                navigate('E_Prescription_Generation');
                              }}
                            >
                              Open E-Rx
                            </button>
                          ) : (
                            <span className="badge">
                              Assigned to {visitDoc?.name || v.assignedDoctorId} · Read Only
                            </span>
                          )
                        )}
                      </div>

                      {/* Clinical Vitals & Owner Sub-Cards */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 8 }}>
                        <div style={subCardStyle}>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Chief Complaints</div>
                          <strong style={{ display: 'block', marginTop: 2 }}>{v.complaints || '-'}</strong>
                        </div>
                        <div style={subCardStyle}>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Vitals Snapshot</div>
                          <strong style={{ display: 'block', marginTop: 2 }}>
                            {v.tempF}°F · SpO2 {v.spo2}%
                          </strong>
                          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                            PR {v.pr} bpm · BP {v.bp}
                          </div>
                        </div>
                        <div style={subCardStyle}>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Triage &amp; Vitals Owner</div>
                          <strong style={{ display: 'block', marginTop: 2 }}>{v.triageCriteria || '-'}</strong>
                          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                            Recorded by: {v.createdByName || v.createdByUsername || 'Staff'}
                          </div>
                        </div>
                        {labMltNames.length > 0 && (
                          <div style={subCardStyle}>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Lab Technician (MLT)</div>
                            <strong style={{ display: 'block', marginTop: 2 }}>{labMltNames.join(', ')}</strong>
                          </div>
                        )}
                      </div>

                      {/* Diagnosis & Medicines Given Sub-Cards */}
                      {linkedRxList.length > 0 ? (
                        linkedRxList.map((rx) => (
                          <div key={rx.id} style={outlinedCardStyle}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <strong>Diagnosis: {rx.diagnosis || '-'}</strong>
                                <span className="badge">{rx.id}</span>
                                <span className="badge">{formatClinicalDateTime(rx.createdAt)}</span>
                                {rx.surgicalIntervention && (
                                  <span className="badge flow-badge-ALERT">Surgical Intervention</span>
                                )}
                              </div>
                              {canOpenRxView && (
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => {
                                    setSelectedPrescriptionId(rx.id);
                                    navigate('E_Prescription_View');
                                  }}
                                >
                                  <Printer size={12} /> View E-Rx
                                </button>
                              )}
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8, marginBottom: 8 }}>
                              <div style={subCardStyle}>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Clinical Findings</div>
                                <div>{rx.clinicalFindings || '-'}</div>
                              </div>
                              <div style={subCardStyle}>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Procedures &amp; Notes</div>
                                <div>{rx.proceduresConducted || '-'}</div>
                              </div>
                              <div style={subCardStyle}>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Advice &amp; Follow-up</div>
                                <div>
                                  {rx.advice || '-'}
                                  {rx.followUpDate ? ` · Follow-up: ${rx.followUpDate}` : ''}
                                </div>
                              </div>
                            </div>

                            {rx.items.length > 0 && (
                              <div>
                                <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>
                                  Medicines Given ({rx.items.length})
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
                                  {rx.items.map((med, idx) => (
                                    <div key={`${rx.id}-med-${idx}`} style={subCardStyle}>
                                      <div style={{ fontWeight: 700 }}>
                                        {med.drugName} {med.strength}
                                      </div>
                                      <div style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 2 }}>
                                        {med.formType} · {med.dosage.morning}-{med.dosage.afternoon}-{med.dosage.evening}-{med.dosage.night} ({med.dietPreference}) · {med.durationDays}d · Qty {med.totalUnits}
                                      </div>
                                      {med.specialOrders && (
                                        <div style={{ color: 'var(--text-muted)', fontSize: 11.5, marginTop: 2 }}>
                                          Order: {med.specialOrders}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <div style={subCardStyle}>No E-Prescription issued for this visit yet.</div>
                      )}

                      {/* Linked Lab Test & Bill Cards */}
                      {(linkedLabs.length > 0 || linkedBills.length > 0) && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8 }}>
                          {linkedLabs.map((lab) => (
                            <div key={lab.id} style={outlinedCardStyle}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                                <strong>Lab: {lab.testName}</strong>
                                <span className="badge">{formatLabStatusLabel(lab.status)}</span>
                              </div>
                              <div style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 4 }}>
                                MLT: {lab.mltName || '-'} · Dr: {lab.doctorName || lab.referredByDoctor}
                              </div>
                              <div style={{ color: 'var(--text-muted)', fontSize: 11.5, marginTop: 2 }}>
                                {lab.sampleCollectedTime ? `Sample: ${formatClinicalDateTime(lab.sampleCollectedTime)}` : 'Sample: Pending'}
                                {lab.reportedTime ? ` · Completed: ${formatClinicalDateTime(lab.reportedTime)}` : ''}
                              </div>
                              {lab.results.length > 0 && (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6, marginTop: 6 }}>
                                  {lab.results.map((r, ri) => (
                                    <div key={`${lab.id}-vr-${ri}`} style={subCardStyle}>
                                      <div style={{ fontWeight: 600 }}>{r.parameter}</div>
                                      <div>
                                        {r.value || '-'} {r.unit} ({r.flag})
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {lab.interpretations && (
                                <div style={{ ...subCardStyle, marginTop: 6 }}>{lab.interpretations}</div>
                              )}
                              {canOpenLabPrint && isLabReportReady(lab.status) && (
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  style={{ marginTop: 8 }}
                                  onClick={() => {
                                    setSelectedLabReportId(lab.id);
                                    navigate('Lab_Report_Print_Page');
                                  }}
                                >
                                  <Printer size={11} /> Print Report
                                </button>
                              )}
                            </div>
                          ))}

                          {linkedBills.map((bill) => (
                            <div key={bill.saleId} style={outlinedCardStyle}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                                <strong>Pharmacy Bill {bill.saleId}</strong>
                                <span className="badge flow-badge-DOCTOR">Paid · ₹{bill.totalAmount.toFixed(2)} ({bill.paymentMode})</span>
                              </div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                                Billed: {formatClinicalDateTime(bill.createdAt)}
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 6, marginTop: 6 }}>
                                {bill.items.map((it, bi) => (
                                  <div key={`${bill.saleId}-li-${bi}`} style={subCardStyle}>
                                    <strong>{it.brandName}</strong>
                                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                                      Qty {it.billableCount} · Batch {it.batchNo} · ₹{it.amount.toFixed(2)}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 6. Consolidated Medicines Given Cards */}
      {showMedicines && (
        <div className="card">
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 15, marginBottom: 10 }}>
            <Pill size={16} /> Medicines Given &amp; Dispensed Cards ({allMedicineHistory.length})
          </strong>
          {allMedicineHistory.length === 0 ? (
            <div style={subCardStyle}>No medicines prescribed or dispensed yet.</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 10 }}>
              {allMedicineHistory.map((row) => (
                <div key={row.key} style={outlinedCardStyle}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <strong>{row.dateLabel}</strong>
                    <span className="badge">{row.source}</span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>{row.medicineName}</div>
                  <div style={{ ...subCardStyle, marginTop: 6 }}>{row.details}</div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: 11.5, marginTop: 6 }}>
                    Diagnosis / Reason: <b>{row.reason}</b>
                  </div>
                  <div style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>
                    Attended By: {row.attendedBy}
                  </div>
                  {row.prescriptionId && canOpenRxView && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ marginTop: 8 }}
                      onClick={() => {
                        setSelectedPrescriptionId(row.prescriptionId!);
                        navigate('E_Prescription_View');
                      }}
                    >
                      <FileText size={11} /> E-Rx {row.prescriptionId}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 7. All Lab Test Reports Cards */}
      {showLabs && (
        <div className="card">
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 15, marginBottom: 10 }}>
            <FlaskConical size={16} /> Lab Report Cards ({patientLabs.length})
          </strong>
          {patientLabs.length === 0 ? (
            <div style={subCardStyle}>No lab reports recorded for this patient.</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
              {patientLabs.map((rep) => {
                const isLabSelected = selectedLabCardId === rep.id;
                return (
                  <div
                    key={rep.id}
                    onClick={() => setSelectedLabCardId(rep.id)}
                    style={{
                      ...outlinedCardStyle,
                      cursor: 'pointer',
                      border: isLabSelected ? '2px solid #0f172a' : '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong>{rep.testName}</strong>
                      <span className="badge">{formatLabStatusLabel(rep.status)}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                      {formatClinicalDateTime(rep.reportedTime || rep.sampleCollectedTime)} · Dr: {rep.referredByDoctor || '-'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                      Click card to view lab report
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 8. All Pharmacy & Billing Cards */}
      {showBills && (
        <div className="card">
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 15, marginBottom: 10 }}>
            <Receipt size={16} /> Pharmacy Invoice Cards ({patientBills.length})
          </strong>
          {patientBills.length === 0 ? (
            <div style={subCardStyle}>No pharmacy bills recorded for this patient.</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
              {patientBills.map((bill) => {
                const isBillSelected = selectedBillCardId === bill.saleId;
                return (
                  <div
                    key={bill.saleId}
                    onClick={() => setSelectedBillCardId(isBillSelected ? null : bill.saleId)}
                    style={{
                      ...outlinedCardStyle,
                      cursor: 'pointer',
                      border: isBillSelected ? '2px solid #0f172a' : '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontFamily: 'monospace' }}>{bill.saleId}</strong>
                      <span className="badge">{bill.billType}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                      {formatClinicalDateTime(bill.createdAt)} · {bill.paymentMode} · <b>₹{bill.totalAmount.toFixed(2)}</b>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                      {isBillSelected ? 'Selected · Click to collapse' : 'Click card to view billed items'}
                    </div>
                    {isBillSelected && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border-subtle)', cursor: 'default' }}
                      >
                        {bill.prescriptionId && (
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 6 }}>
                            Linked E-Rx: {bill.prescriptionId}
                          </div>
                        )}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 6 }}>
                          {bill.items.map((it, idx) => (
                            <div key={`${bill.saleId}-it-${idx}`} style={subCardStyle}>
                              <strong>{it.brandName || it.productName}</strong>
                              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                                Qty {it.billableCount} · Batch {it.batchNo} · ₹{it.amount.toFixed(2)}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Centered Lab Report Modal */}
      <CenterModal
        open={Boolean(modalLabReport)}
        maxWidth={780}
        title={modalLabReport ? `Lab Report · ${modalLabReport.testName}` : 'Lab Report'}
        badge={
          modalLabReport ? (
            <span className="badge">{formatLabStatusLabel(modalLabReport.status)}</span>
          ) : undefined
        }
        onClose={() => setSelectedLabCardId(null)}
      >
        {modalLabReport && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
              <div style={subCardStyle}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Patient</div>
                <strong>{patient.name}</strong>
                <div style={{ fontSize: 11.5, fontFamily: 'monospace' }}>{patient.mrn}</div>
              </div>
              <div style={subCardStyle}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Report &amp; Barcode</div>
                <strong style={{ fontFamily: 'monospace' }}>{modalLabReport.id}</strong>
                <div style={{ fontSize: 11.5, fontFamily: 'monospace' }}>Barcode: {modalLabReport.barcode}</div>
              </div>
              <div style={subCardStyle}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Doctor &amp; MLT</div>
                <strong>{modalLabReport.referredByDoctor || '-'}</strong>
                <div style={{ fontSize: 11.5 }}>MLT: {modalLabReport.mltName || '-'}</div>
              </div>
              <div style={subCardStyle}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Timings</div>
                <div style={{ fontSize: 11.5 }}>
                  Sample: {modalLabReport.sampleCollectedTime ? formatClinicalDateTime(modalLabReport.sampleCollectedTime) : 'Pending'}
                </div>
                <div style={{ fontSize: 11.5 }}>
                  Completed: {modalLabReport.reportedTime ? formatClinicalDateTime(modalLabReport.reportedTime) : 'Pending'}
                </div>
              </div>
            </div>

            {modalLabReport.results.length > 0 ? (
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Parameter</th>
                      <th>Result</th>
                      <th>Unit</th>
                      <th>Reference Range</th>
                      <th>Flag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modalLabReport.results.map((r, i) => (
                      <tr key={`${modalLabReport.id}-mres-${i}`}>
                        <td><strong>{r.parameter}</strong></td>
                        <td><strong>{r.value || '-'}</strong></td>
                        <td>{r.unit || '-'}</td>
                        <td>{r.refRange || '-'}</td>
                        <td>
                          <span className={`badge ${r.flag && r.flag !== 'Normal' ? 'flow-badge-ALERT' : ''}`}>
                            {r.flag || 'Normal'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={subCardStyle}>No parameter results entered yet.</div>
            )}

            {modalLabReport.interpretations && (
              <div style={subCardStyle}>
                <strong>Clinical Interpretation:</strong> {modalLabReport.interpretations}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 6 }}>
              {canOpenLabPrint && isLabReportReady(modalLabReport.status) && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    const repId = modalLabReport.id;
                    setSelectedLabCardId(null);
                    setSelectedLabReportId(repId);
                    navigate('Lab_Report_Print_Page');
                  }}
                >
                  <Printer size={12} /> View / Print Full Report
                </button>
              )}
              <button type="button" className="btn btn-sm" onClick={() => setSelectedLabCardId(null)}>
                Close
              </button>
            </div>
          </div>
        )}
      </CenterModal>
    </div>
  );
};
