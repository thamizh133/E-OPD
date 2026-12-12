import React, { useMemo, useState } from 'react';
import { DischargeSummaryPrintView } from '../components/DischargeSummaryPrintView';
import { Eye, FileText, Plus, Printer, Trash2, X } from '../components/Icons';
import { SearchableSelect } from '../components/SearchableSelect';
import { useEopd } from '../context/EopdContext';
import { canDelete } from '../data/rbac';
import {
  DischargeInvestigationRow,
  DischargeMedicationRow,
  DischargeSummary,
  DischargeTemplateId,
  DischargeType,
} from '../types/eopd';

const TEMPLATE_OPTIONS: {
  id: DischargeTemplateId;
  title: string;
  badge: string;
  description: string;
}[] = [
  {
    id: 'NABH_6TH_ED',
    title: 'NABH 6th Edition',
    badge: 'AAC.12 / AAC.13 & ABDM',
    description: 'Full structured card/table format with ADR alert, med reconciliation & checklist.',
  },
  {
    id: 'STANDARD_PLAIN',
    title: 'Standard Indian Hospital',
    badge: 'Plain Letterhead',
    description: 'Clean, classic Indian hospital plain-text/letterhead discharge summary.',
  },
  {
    id: 'SURGICAL_POSTOP',
    title: 'Surgical / Post-Operative',
    badge: 'Implant Traceability',
    description: 'Includes surgery date, surgeon/anesthetist, intra-op notes, implant serial & biopsy.',
  },
  {
    id: 'MATERNITY_NEONATAL',
    title: 'Maternity & Neonatal',
    badge: 'OB-GYN & Newborn',
    description: 'Includes G/P/A/L, gestation, delivery mode, Apgar score, birth weight & feeding.',
  },
  {
    id: 'DAYCARE_SHORT_STAY',
    title: 'Daycare / Short-Stay (<24h)',
    badge: 'Dialysis / Chemo / Day Surg',
    description: 'Includes Time In/Out, daycare unit type, session notes & recovery status.',
  },
  {
    id: 'EMERGENCY_ICU',
    title: 'Emergency (ED) / ICU',
    badge: 'Critical Care & Triage',
    description: 'Includes arrival mode, triage color, GCS score, stabilization & system-wise course.',
  },
];

function nowLocalInput(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function createEmptySummary(
  templateId: DischargeTemplateId,
  clinicPhone: string,
  actorName: string,
  actorRegNo: string
): Omit<DischargeSummary, 'id' | 'createdAt'> {
  return {
    templateId,
    patientMrn: '',
    docControlNo: 'HOSP/MRD/DS/01',
    ipdNo: '',
    abhaNumber: '',
    bloodGroup: '',
    wardBedNo: '',
    mlcStatus: 'Non-MLC',
    mlcNo: '',
    payerTpa: 'Cash',
    preAuthPolicyId: '',
    admissionDateTime: nowLocalInput(),
    dischargeDateTime: nowLocalInput(),
    dischargeType: 'Routine / Planned',
    treatingDoctorId: '',
    treatingDoctorName: '',
    treatingDoctorRegNo: '',
    department: 'General Medicine',
    allergiesStatus: 'NKDA',
    allergiesDetails: '',
    provisionalDiagnosis: '',
    finalDiagnosis: '',
    icd10Code: '',
    presentingComplaints: '',
    pastHistory: '',
    admissionExamFindings: '',
    admissionVitals: { tempF: '', pulse: '', bp: '', rr: '18', spo2: '', oxygenSupport: 'Room Air' },
    investigations: [],
    proceduresPerformed: '',
    hospitalCourse: '',
    surgicalDetails: {
      surgeryDateTime: nowLocalInput(),
      anatomicalSite: '',
      surgeonName: '',
      anesthetistName: '',
      anesthesiaType: 'General',
      intraOpFindings: '',
      implantName: '',
      implantSerialNo: '',
      histopathologySent: 'No',
    },
    maternityDetails: {
      obstetricHistory: 'G1P1A0L1',
      gestationWeeks: '39',
      deliveryMode: 'Normal Vaginal Delivery (NVD)',
      deliveryIndication: '',
      deliveryDateTime: nowLocalInput(),
      placentaStatus: 'Complete',
      perinealTear: 'Intact / Episiotomy healthy',
      babySex: 'Female',
      birthWeightKg: '',
      apgar1Min: '8',
      apgar5Min: '9',
      resuscitationRequired: 'No',
      breastfeedingInitiatedHours: '1',
      congenitalAnomalies: 'Nil',
    },
    daycareDetails: {
      unitType: 'Day Surgery',
      timeIn: '09:00 AM',
      timeOut: '04:00 PM',
      sessionSpecifics: '',
      postProcedureRecovery: 'Vitals stable, tolerating oral fluids, ambulating.',
    },
    emergencyIcuDetails: {
      arrivalMode: 'Ambulance',
      triageCategory: 'Yellow (Urgent)',
      gcsScore: 'E4 V5 M6 (15/15)',
      stabilizationMeasures: '',
      systemWiseCourse: '',
    },
    clinicalStatus: 'Afebrile & Hemodynamically Stable',
    mobilityStatus: 'Independent',
    dischargeVitals: { tempF: '98.4', pulse: '76', bp: '120/80', rr: '18', spo2: '98', painScore: '0' },
    medications: [],
    stoppedHomeMeds: 'None',
    dietLifestyleAdvice: 'Normal balanced diet; adequate hydration.',
    activityWoundCare: 'Resume light daily activities gradually.',
    redFlagSigns: `Report immediately to Emergency (${clinicPhone || 'Hospital Helpline'}) if high fever (>101°F), chest pain, shortness of breath, persistent vomiting, active bleeding, or altered consciousness occurs.`,
    followUpDateTime: '',
    followUpDepartmentHelpline: clinicPhone || '',
    documentsHandedOver: {
      originalSummary: true,
      labReports: true,
      implantCard: false,
      finalBill: true,
    },
    preparedByName: actorName,
    preparedByRegNo: actorRegNo,
    verifiedByName: '',
    verifiedByRegNo: '',
    status: 'Generated',
  };
}

export const DischargeSummaryPage: React.FC = () => {
  const {
    clinic,
    patients,
    visits,
    prescriptions,
    labReports,
    staff,
    dischargeSummaries,
    saveDischargeSummary,
    deleteDischargeSummary,
    loggedInUser,
    currentRole,
  } = useEopd();

  const currentStaff = staff.find(
    (s) => s.id === loggedInUser?.staffId || s.loginUsername === loggedInUser?.username
  );

  const [form, setForm] = useState<Omit<DischargeSummary, 'id' | 'createdAt'> & { id?: string }>(() =>
    createEmptySummary(
      'NABH_6TH_ED',
      clinic.contactNumber,
      loggedInUser?.name || '',
      currentStaff?.registrationNumber || ''
    )
  );
  const [generatedPreview, setGeneratedPreview] = useState<DischargeSummary | null>(null);
  const [showEditor, setShowEditor] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const patientOptions = useMemo(
    () =>
      patients.map((p) => ({
        value: p.mrn,
        label: `${p.name} (${p.mrn})`,
        sublabel: `${p.age}Y / ${p.sex} • ${p.phoneNumber}`,
        searchText: `${p.name} ${p.mrn} ${p.phoneNumber}`,
      })),
    [patients]
  );

  const selectedPatient = patients.find((p) => p.mrn === form.patientMrn);

  const handleSelectTemplate = (templateId: DischargeTemplateId) => {
    setForm((prev) => ({ ...prev, templateId }));
    if (generatedPreview) {
      setGeneratedPreview((prev) => (prev ? { ...prev, templateId } : null));
    }
  };

  const handleSelectPatient = (mrn: string) => {
    const pt = patients.find((p) => p.mrn === mrn);
    if (!pt) {
      setForm((prev) => ({ ...prev, patientMrn: mrn }));
      return;
    }

    const ptVisits = visits
      .filter((v) => v.patientMrn === mrn)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const latestVisit = ptVisits[0];

    const ptRxList = prescriptions
      .filter((r) => r.patientMrn === mrn)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const latestRx = ptRxList[0];

    const ptLabs = labReports.filter((r) => r.patientMrn === mrn && r.results && r.results.length > 0);
    const invRows: DischargeInvestigationRow[] = ptLabs.map((r) => ({
      date: r.reportedTime ? new Date(r.reportedTime).toLocaleDateString('en-IN') : '',
      modality: r.testName,
      keyFindings: r.results
        .slice(0, 4)
        .map((res) => `${res.parameter}: ${res.value} ${res.unit}${res.flag !== 'Normal' ? ` (${res.flag})` : ''}`)
        .join('; '),
      remarks: r.interpretations || r.status,
    }));

    const medRows: DischargeMedicationRow[] = (latestRx?.items || []).map((it) => ({
      genericBrandName: `${it.formType}. ${it.drugName}`,
      strength: it.strength || '—',
      route: it.formType === 'Injection' ? 'IV / IM' : it.formType === 'Ointment' ? 'Topical' : 'Oral',
      frequencyTiming: `${it.dosage.morning}-${it.dosage.afternoon}-${it.dosage.evening}-${it.dosage.night} (${it.dietPreference})`,
      duration: `${it.durationDays} Days`,
      instructions: it.specialOrders || 'As directed',
    }));

    const docMember =
      staff.find((s) => s.id === (latestRx?.doctorId || latestVisit?.assignedDoctorId)) ||
      (currentRole === 'DOCTOR' ? currentStaff : undefined);

    const hasAllergies = Boolean(pt.allergies && pt.allergies.trim() && pt.allergies.trim().toLowerCase() !== 'none' && pt.allergies.trim().toLowerCase() !== 'nkda');
    const historyText = pt.diseaseHistory?.length
      ? pt.diseaseHistory.map((d) => `${d.disease}${d.medications ? ` (${d.medications})` : ''}`).join(', ')
      : 'No significant past medical history recorded.';

    setForm((prev) => ({
      ...prev,
      id: undefined,
      patientMrn: mrn,
      visitId: latestVisit?.id,
      prescriptionId: latestRx?.id,
      ipdNo: prev.ipdNo || `IPD-${mrn.replace(/[^0-9]/g, '').slice(-6) || '001'}`,
      abhaNumber: pt.govIdOptional || prev.abhaNumber,
      admissionDateTime: latestVisit?.createdAt ? latestVisit.createdAt.slice(0, 16) : prev.admissionDateTime,
      dischargeDateTime: nowLocalInput(),
      treatingDoctorId: docMember?.id || '',
      treatingDoctorName: docMember?.name || latestVisit?.attendedByDoctorName || latestRx?.referredBy || '',
      treatingDoctorRegNo: docMember?.registrationNumber || '',
      allergiesStatus: hasAllergies ? 'Yes' : 'NKDA',
      allergiesDetails: hasAllergies ? pt.allergies : '',
      provisionalDiagnosis: latestRx?.diagnosis || '',
      finalDiagnosis: latestRx?.diagnosis || '',
      presentingComplaints: latestRx?.complaints || latestVisit?.complaints || '',
      pastHistory: historyText,
      admissionExamFindings: latestRx?.clinicalFindings || '',
      admissionVitals: {
        tempF: latestVisit ? String(latestVisit.tempF) : '',
        pulse: latestVisit ? String(latestVisit.pr) : '',
        bp: latestVisit?.bp || '',
        rr: '18',
        spo2: latestVisit ? String(latestVisit.spo2) : '',
        oxygenSupport: 'Room Air',
      },
      investigations: invRows,
      proceduresPerformed: latestRx?.proceduresConducted || 'Nil (Managed conservatively)',
      hospitalCourse:
        latestRx?.notes ||
        `Patient admitted with ${latestRx?.complaints || latestVisit?.complaints || 'complaints'}, managed with supportive and targeted therapy, responded well, and is being discharged in stable condition.`,
      medications: medRows,
      dietLifestyleAdvice: latestRx?.advice || prev.dietLifestyleAdvice,
      followUpDateTime: latestRx?.followUpDate ? `${latestRx.followUpDate}T10:00` : '',
      followUpDepartmentHelpline: `${docMember?.name || 'OPD'} | ${clinic.contactNumber}`,
      verifiedByName: currentRole === 'DOCTOR' ? loggedInUser?.name || '' : docMember?.name || '',
      verifiedByRegNo: currentRole === 'DOCTOR' ? currentStaff?.registrationNumber || '' : docMember?.registrationNumber || '',
    }));
    setStatusMsg(`Auto-filled clinical details for ${pt.name} (${pt.mrn}).`);
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patientMrn) {
      setStatusMsg('Please select a patient first.');
      return;
    }
    const saved = saveDischargeSummary({ ...form, status: 'Generated' });
    setGeneratedPreview(saved);
    setShowEditor(false);
    setStatusMsg(`Discharge Summary ${saved.id} generated and saved.`);
  };

  const addInvestigationRow = () => {
    setForm((prev) => ({
      ...prev,
      investigations: [...prev.investigations, { date: '', modality: '', keyFindings: '', remarks: '' }],
    }));
  };

  const addMedicationRow = () => {
    setForm((prev) => ({
      ...prev,
      medications: [
        ...prev.medications,
        { genericBrandName: '', strength: '', route: 'Oral', frequencyTiming: '1-0-1 (After food)', duration: '5 Days', instructions: 'New' },
      ],
    }));
  };

  return (
    <div>
      {/* Step 1 & 2 Control Card */}
      <div className="card no-print">
        <div className="card-header">
          <div>
            <h2 className="card-title">Discharge Summary Generator</h2>
            <p className="card-subtitle">
              Step 1: Select Template &rarr; Step 2: Select Patient &rarr; Step 3: Click Generate &amp; Print/PDF
            </p>
          </div>
        </div>

        {statusMsg && (
          <div className="alert-banner alert-info" style={{ marginBottom: 14 }}>
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Step 1: Select Template */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>1. Select Discharge Summary Template</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {TEMPLATE_OPTIONS.map((tpl) => {
              const active = form.templateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl.id)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: active ? '2px solid #0284c7' : '1px solid var(--border-strong)',
                    background: active ? '#f0f9ff' : '#ffffff',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{tpl.title}</span>
                    {active && <span className="badge badge-info">Selected</span>}
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#0369a1', marginTop: 2 }}>{tpl.badge}</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>{tpl.description}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Select Patient */}
        <form onSubmit={handleGenerate}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12, alignItems: 'end', marginBottom: 14 }}>
            <div className="form-field" style={{ marginBottom: 0 }}>
              <label>2. Select Patient (auto-fills demographics, vitals, E-Rx &amp; lab reports) *</label>
              <SearchableSelect
                value={form.patientMrn}
                onChange={handleSelectPatient}
                options={patientOptions}
                placeholder="-- Search patient by Name, MRN or Phone --"
                searchPlaceholder="Type name, MRN or phone..."
                required
              />
            </div>
            <div className="form-field" style={{ marginBottom: 0 }}>
              <label>Discharge Type (NABH AAC.12)</label>
              <select
                value={form.dischargeType}
                onChange={(e) => setForm((p) => ({ ...p, dischargeType: e.target.value as DischargeType }))}
              >
                <option value="Routine / Planned">Routine / Planned Discharge</option>
                <option value="LAMA / DAMA">LAMA / DAMA (Against Medical Advice)</option>
                <option value="Referred / Transferred">Referred / Transferred to Higher Center</option>
                <option value="Death Summary">Death Summary</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                <FileText size={15} /> Generate Summary
              </button>
            </div>
          </div>

          {showEditor && form.patientMrn && (
            <div style={{ borderTop: '1px solid var(--border-strong)', paddingTop: 14, marginTop: 8 }}>
              <div className="form-grid" style={{ marginBottom: 12 }}>
                <div className="form-field">
                  <label>IPD / Episode No</label>
                  <input value={form.ipdNo} onChange={(e) => setForm((p) => ({ ...p, ipdNo: e.target.value }))} />
                </div>
                <div className="form-field">
                  <label>Ward / Bed No</label>
                  <input
                    placeholder="e.g., Ward 2 / Bed 14"
                    value={form.wardBedNo}
                    onChange={(e) => setForm((p) => ({ ...p, wardBedNo: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label>Admission Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    value={form.admissionDateTime}
                    onChange={(e) => setForm((p) => ({ ...p, admissionDateTime: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label>Discharge Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    value={form.dischargeDateTime}
                    onChange={(e) => setForm((p) => ({ ...p, dischargeDateTime: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label>Final Diagnosis</label>
                  <input
                    value={form.finalDiagnosis}
                    onChange={(e) => setForm((p) => ({ ...p, finalDiagnosis: e.target.value }))}
                    placeholder="Primary diagnosis"
                  />
                </div>
                <div className="form-field">
                  <label>ICD-10 Code</label>
                  <input
                    value={form.icd10Code}
                    onChange={(e) => setForm((p) => ({ ...p, icd10Code: e.target.value }))}
                    placeholder="e.g., J18.9"
                  />
                </div>
              </div>

              {/* Specialty Inputs */}
              {form.templateId === 'SURGICAL_POSTOP' && form.surgicalDetails && (
                <div className="form-grid" style={{ background: '#f8fafc', padding: 10, borderRadius: 6, marginBottom: 12 }}>
                  <div className="form-field">
                    <label>Surgeon Name</label>
                    <input
                      value={form.surgicalDetails.surgeonName}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, surgicalDetails: { ...p.surgicalDetails!, surgeonName: e.target.value } }))
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label>Anesthesia Type</label>
                    <input
                      value={form.surgicalDetails.anesthesiaType}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, surgicalDetails: { ...p.surgicalDetails!, anesthesiaType: e.target.value } }))
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label>Implant Name</label>
                    <input
                      value={form.surgicalDetails.implantName}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, surgicalDetails: { ...p.surgicalDetails!, implantName: e.target.value } }))
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label>Implant Serial / Lot No</label>
                    <input
                      value={form.surgicalDetails.implantSerialNo}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, surgicalDetails: { ...p.surgicalDetails!, implantSerialNo: e.target.value } }))
                      }
                    />
                  </div>
                </div>
              )}

              {form.templateId === 'MATERNITY_NEONATAL' && form.maternityDetails && (
                <div className="form-grid" style={{ background: '#f8fafc', padding: 10, borderRadius: 6, marginBottom: 12 }}>
                  <div className="form-field">
                    <label>Obstetric History (G/P/A/L)</label>
                    <input
                      value={form.maternityDetails.obstetricHistory}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, maternityDetails: { ...p.maternityDetails!, obstetricHistory: e.target.value } }))
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label>Mode of Delivery</label>
                    <input
                      value={form.maternityDetails.deliveryMode}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, maternityDetails: { ...p.maternityDetails!, deliveryMode: e.target.value } }))
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label>Baby Sex / Birth Weight (kg)</label>
                    <input
                      value={form.maternityDetails.birthWeightKg}
                      placeholder="e.g., 3.1"
                      onChange={(e) =>
                        setForm((p) => ({ ...p, maternityDetails: { ...p.maternityDetails!, birthWeightKg: e.target.value } }))
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label>Apgar (1 min / 5 min)</label>
                    <input
                      value={`${form.maternityDetails.apgar1Min}/${form.maternityDetails.apgar5Min}`}
                      onChange={(e) => {
                        const [a1 = '', a5 = ''] = e.target.value.split('/');
                        setForm((p) => ({ ...p, maternityDetails: { ...p.maternityDetails!, apgar1Min: a1.trim(), apgar5Min: a5.trim() } }));
                      }}
                    />
                  </div>
                </div>
              )}

              {form.templateId === 'DAYCARE_SHORT_STAY' && form.daycareDetails && (
                <div className="form-grid" style={{ background: '#f8fafc', padding: 10, borderRadius: 6, marginBottom: 12 }}>
                  <div className="form-field">
                    <label>Daycare Unit Type</label>
                    <input
                      value={form.daycareDetails.unitType}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, daycareDetails: { ...p.daycareDetails!, unitType: e.target.value } }))
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label>Time In</label>
                    <input
                      value={form.daycareDetails.timeIn}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, daycareDetails: { ...p.daycareDetails!, timeIn: e.target.value } }))
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label>Time Out</label>
                    <input
                      value={form.daycareDetails.timeOut}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, daycareDetails: { ...p.daycareDetails!, timeOut: e.target.value } }))
                      }
                    />
                  </div>
                </div>
              )}

              {form.templateId === 'EMERGENCY_ICU' && form.emergencyIcuDetails && (
                <div className="form-grid" style={{ background: '#f8fafc', padding: 10, borderRadius: 6, marginBottom: 12 }}>
                  <div className="form-field">
                    <label>Triage Category</label>
                    <select
                      value={form.emergencyIcuDetails.triageCategory}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, emergencyIcuDetails: { ...p.emergencyIcuDetails!, triageCategory: e.target.value } }))
                      }
                    >
                      <option value="Red (Resuscitation)">Red (Resuscitation)</option>
                      <option value="Yellow (Urgent)">Yellow (Urgent)</option>
                      <option value="Green (Non-urgent)">Green (Non-urgent)</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>GCS Score</label>
                    <input
                      value={form.emergencyIcuDetails.gcsScore}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, emergencyIcuDetails: { ...p.emergencyIcuDetails!, gcsScore: e.target.value } }))
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label>Stabilization Measures</label>
                    <input
                      value={form.emergencyIcuDetails.stabilizationMeasures}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          emergencyIcuDetails: { ...p.emergencyIcuDetails!, stabilizationMeasures: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
              )}

              <div className="form-field">
                <label>Course in Hospital &amp; Treatment Given</label>
                <textarea
                  rows={3}
                  value={form.hospitalCourse}
                  onChange={(e) => setForm((p) => ({ ...p, hospitalCourse: e.target.value }))}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 6 }}>
                <strong style={{ fontSize: 12 }}>Investigations ({form.investigations.length})</strong>
                <button type="button" className="btn btn-sm" onClick={addInvestigationRow}>
                  <Plus size={13} /> Add Investigation
                </button>
              </div>
              {form.investigations.map((inv, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr 2fr 1fr', gap: 6, marginBottom: 6 }}>
                  <input
                    placeholder="Date"
                    value={inv.date}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        investigations: p.investigations.map((r, i) => (i === idx ? { ...r, date: e.target.value } : r)),
                      }))
                    }
                  />
                  <input
                    placeholder="Modality"
                    value={inv.modality}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        investigations: p.investigations.map((r, i) => (i === idx ? { ...r, modality: e.target.value } : r)),
                      }))
                    }
                  />
                  <input
                    placeholder="Key Findings"
                    value={inv.keyFindings}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        investigations: p.investigations.map((r, i) => (i === idx ? { ...r, keyFindings: e.target.value } : r)),
                      }))
                    }
                  />
                  <input
                    placeholder="Remarks"
                    value={inv.remarks}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        investigations: p.investigations.map((r, i) => (i === idx ? { ...r, remarks: e.target.value } : r)),
                      }))
                    }
                  />
                </div>
              ))}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 6 }}>
                <strong style={{ fontSize: 12 }}>Discharge Medications ({form.medications.length})</strong>
                <button type="button" className="btn btn-sm" onClick={addMedicationRow}>
                  <Plus size={13} /> Add Medication
                </button>
              </div>
              {form.medications.map((med, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1.5fr 1fr 1.5fr', gap: 6, marginBottom: 6 }}>
                  <input
                    placeholder="Medicine Name"
                    value={med.genericBrandName}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        medications: p.medications.map((r, i) => (i === idx ? { ...r, genericBrandName: e.target.value } : r)),
                      }))
                    }
                  />
                  <input
                    placeholder="Strength"
                    value={med.strength}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        medications: p.medications.map((r, i) => (i === idx ? { ...r, strength: e.target.value } : r)),
                      }))
                    }
                  />
                  <input
                    placeholder="Frequency"
                    value={med.frequencyTiming}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        medications: p.medications.map((r, i) => (i === idx ? { ...r, frequencyTiming: e.target.value } : r)),
                      }))
                    }
                  />
                  <input
                    placeholder="Duration"
                    value={med.duration}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        medications: p.medications.map((r, i) => (i === idx ? { ...r, duration: e.target.value } : r)),
                      }))
                    }
                  />
                  <input
                    placeholder="Instructions"
                    value={med.instructions}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        medications: p.medications.map((r, i) => (i === idx ? { ...r, instructions: e.target.value } : r)),
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </form>
      </div>

      {/* Live Printable Preview */}
      {generatedPreview && (
        <div style={{ marginTop: 16 }}>
          <div
            className="no-print"
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}
          >
            <strong style={{ fontSize: 13 }}>Preview: {generatedPreview.id}</strong>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-sm" onClick={() => setShowEditor((v) => !v)}>
                {showEditor ? 'Hide Form' : 'Edit Fields'}
              </button>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => window.print()}>
                <Printer size={14} /> Print / Save PDF
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setGeneratedPreview(null);
                  setShowEditor(true);
                }}
              >
                <X size={14} /> Close
              </button>
            </div>
          </div>
          <DischargeSummaryPrintView
            summary={generatedPreview}
            patient={patients.find((p) => p.mrn === generatedPreview.patientMrn) || selectedPatient}
            clinic={clinic}
          />
        </div>
      )}

      {/* History Table */}
      <div className="card no-print" style={{ marginTop: 16 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">Generated Discharge Summaries ({dischargeSummaries.length})</h3>
            <p className="card-subtitle">Click View / Print to preview or print any saved discharge summary</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Patient</th>
                <th>Template</th>
                <th>Discharge Type</th>
                <th>Final Diagnosis</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {dischargeSummaries.length > 0 ? (
                dischargeSummaries.map((ds) => {
                  const pt = patients.find((p) => p.mrn === ds.patientMrn);
                  const tpl = TEMPLATE_OPTIONS.find((t) => t.id === ds.templateId);
                  return (
                    <tr key={ds.id}>
                      <td><strong>{ds.id}</strong></td>
                      <td>{pt ? `${pt.name} (${pt.mrn})` : ds.patientMrn}</td>
                      <td><span className="badge badge-info">{tpl?.title || ds.templateId}</span></td>
                      <td>{ds.dischargeType}</td>
                      <td>{ds.finalDiagnosis || '—'}</td>
                      <td>{new Date(ds.createdAt).toLocaleDateString('en-IN')}</td>
                      <td style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            const defaults = createEmptySummary(
                              ds.templateId,
                              clinic.contactNumber,
                              loggedInUser?.name || '',
                              currentStaff?.registrationNumber || ''
                            );
                            setGeneratedPreview(ds);
                            setForm({
                              ...defaults,
                              ...ds,
                              surgicalDetails: { ...defaults.surgicalDetails!, ...(ds.surgicalDetails || {}) },
                              maternityDetails: { ...defaults.maternityDetails!, ...(ds.maternityDetails || {}) },
                              daycareDetails: { ...defaults.daycareDetails!, ...(ds.daycareDetails || {}) },
                              emergencyIcuDetails: { ...defaults.emergencyIcuDetails!, ...(ds.emergencyIcuDetails || {}) },
                            });
                            setShowEditor(false);
                          }}
                        >
                          <Eye size={12} /> View / Print
                        </button>
                        {canDelete(currentRole, 'discharge_summary') && (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => deleteDischargeSummary(ds.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: '#64748b' }}>
                    No discharge summaries generated yet. Select a template and patient above to generate one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
