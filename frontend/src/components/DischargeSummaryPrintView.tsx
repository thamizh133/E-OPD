import React from 'react';
import { ClinicRegistration, DischargeSummary, Patient } from '../types/eopd';

interface Props {
  summary: DischargeSummary;
  patient?: Patient;
  clinic: ClinicRegistration;
}

const TEMPLATE_TITLES: Record<DischargeSummary['templateId'], string> = {
  NABH_6TH_ED: 'DISCHARGE SUMMARY',
  STANDARD_PLAIN: 'DISCHARGE SUMMARY',
  SURGICAL_POSTOP: 'SURGICAL / POST-OPERATIVE DISCHARGE SUMMARY',
  MATERNITY_NEONATAL: 'MATERNITY & NEONATAL DISCHARGE SUMMARY',
  DAYCARE_SHORT_STAY: 'DAYCARE / SHORT-STAY DISCHARGE SUMMARY',
  EMERGENCY_ICU: 'EMERGENCY / ICU TRANSFER & DISCHARGE SUMMARY',
};

const TEMPLATE_BADGES: Record<DischargeSummary['templateId'], string> = {
  NABH_6TH_ED: 'NABH 6th Ed. (AAC.12 / AAC.13) & ABDM Aligned',
  STANDARD_PLAIN: 'Standard Indian Hospital Format',
  SURGICAL_POSTOP: 'NABH 6th Ed. • Surgical & Implant Traceability',
  MATERNITY_NEONATAL: 'NABH 6th Ed. • Obstetric & Neonatal Care',
  DAYCARE_SHORT_STAY: 'NABH 6th Ed. • Daycare (<24h) Unit',
  EMERGENCY_ICU: 'NABH 6th Ed. • Emergency & Critical Care',
};

function fmtDateTime(val?: string): string {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function Checkbox({ checked, label }: { checked: boolean; label: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 12 }}>
      <span
        style={{
          display: 'inline-block',
          width: 11,
          height: 11,
          border: '1px solid #334155',
          textAlign: 'center',
          lineHeight: '10px',
          fontSize: 9,
          fontWeight: 700,
          background: checked ? '#1e3a8a' : '#fff',
          color: checked ? '#fff' : '#0f172a',
        }}
      >
        {checked ? '✓' : ''}
      </span>
      <span>{label}</span>
    </span>
  );
}

const SectionBanner: React.FC<{ title: string }> = ({ title }) => (
  <div
    style={{
      background: '#1e3a8a',
      color: '#ffffff',
      fontSize: 11,
      fontWeight: 700,
      padding: '4px 8px',
      letterSpacing: '0.03em',
      marginTop: 12,
      marginBottom: 6,
      textTransform: 'uppercase',
    }}
  >
    {title}
  </div>
);

export const DischargeSummaryPrintView: React.FC<Props> = ({ summary, patient, clinic }) => {
  const isPlain = summary.templateId === 'STANDARD_PLAIN';
  const hospitalName = clinic.establishmentName || clinic.name || 'Hospital / Clinic';
  const patientName = patient?.name || summary.patientMrn;
  const ageSex = patient ? `${patient.age} Y / ${patient.sex}` : '—';
  const addressContact = patient ? `${patient.address || '—'} | ${patient.phoneNumber || '—'}` : '—';

  if (isPlain) {
    return (
      <div className="print-sheet" style={{ fontSize: 12, lineHeight: 1.5, color: '#111827' }}>
        <div style={{ textAlign: 'center', borderBottom: '2px solid #111827', paddingBottom: 10, marginBottom: 10 }}>
          <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: '0.02em' }}>{hospitalName}</div>
          <div style={{ fontSize: 11, color: '#374151' }}>
            {clinic.address} | Phone: {clinic.contactNumber}
          </div>
          <div style={{ fontSize: 11, color: '#374151' }}>
            Reg No: {clinic.establishmentRegNumber || '—'} | Doc No: {summary.docControlNo || 'HOSP/MRD/DS-01'}
          </div>
          <div style={{ fontSize: 14, fontWeight: 800, marginTop: 6, textDecoration: 'underline' }}>
            DISCHARGE SUMMARY
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5, marginBottom: 10 }}>
          <tbody>
            <tr>
              <td style={{ padding: '3px 6px', width: '50%' }}>
                <strong>Patient Name:</strong> {patientName}
              </td>
              <td style={{ padding: '3px 6px', width: '50%' }}>
                <strong>UHID / IPD No.:</strong> {summary.patientMrn} / {summary.ipdNo || '—'}
              </td>
            </tr>
            <tr>
              <td style={{ padding: '3px 6px' }}>
                <strong>Age / Sex:</strong> {ageSex}
              </td>
              <td style={{ padding: '3px 6px' }}>
                <strong>Admission Date &amp; Time:</strong> {fmtDateTime(summary.admissionDateTime)}
              </td>
            </tr>
            <tr>
              <td style={{ padding: '3px 6px' }}>
                <strong>Contact &amp; Address:</strong> {addressContact}
              </td>
              <td style={{ padding: '3px 6px' }}>
                <strong>Discharge Date &amp; Time:</strong> {fmtDateTime(summary.dischargeDateTime)}
              </td>
            </tr>
            <tr>
              <td style={{ padding: '3px 6px' }}>
                <strong>Consultant &amp; Dept:</strong> {summary.treatingDoctorName || '—'} ({summary.department || 'General'})
              </td>
              <td style={{ padding: '3px 6px' }}>
                <strong>Discharge Type:</strong> {summary.dischargeType}
              </td>
            </tr>
            <tr>
              <td style={{ padding: '3px 6px' }}>
                <strong>Payer / TPA:</strong> {summary.payerTpa || 'Cash'} {summary.preAuthPolicyId ? `(${summary.preAuthPolicyId})` : ''}
              </td>
              <td style={{ padding: '3px 6px' }}>
                <strong>MLC Status:</strong> {summary.mlcStatus === 'MLC' ? `MLC No: ${summary.mlcNo || '—'}` : 'Non-MLC'}
              </td>
            </tr>
          </tbody>
        </table>

        <hr style={{ border: 'none', borderTop: '1px solid #9ca3af', margin: '8px 0' }} />

        <div style={{ marginBottom: 8 }}>
          <strong>KNOWN DRUG / FOOD ALLERGIES:</strong>{' '}
          {summary.allergiesStatus === 'NKDA' ? 'No Known Drug Allergies (NKDA)' : summary.allergiesDetails || '—'}
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>PROVISIONAL DIAGNOSIS AT ADMISSION:</strong> {summary.provisionalDiagnosis || '—'}
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>FINAL DIAGNOSIS AT DISCHARGE:</strong> {summary.finalDiagnosis || '—'}{' '}
          {summary.icd10Code ? `(ICD-10: ${summary.icd10Code})` : ''}
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>CHIEF COMPLAINTS &amp; HISTORY OF PRESENT ILLNESS:</strong>
          <div>{summary.presentingComplaints || '—'}</div>
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>PAST MEDICAL, SURGICAL &amp; PERSONAL HISTORY:</strong>
          <div>{summary.pastHistory || '—'}</div>
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>CLINICAL EXAMINATION &amp; VITALS ON ADMISSION:</strong>
          <div>
            {summary.admissionExamFindings || '—'} | Vitals: Pulse {summary.admissionVitals.pulse || '—'}/min, BP{' '}
            {summary.admissionVitals.bp || '—'} mmHg, Temp {summary.admissionVitals.tempF || '—'} °F, RR{' '}
            {summary.admissionVitals.rr || '—'}/min, SpO2 {summary.admissionVitals.spo2 || '—'}%
          </div>
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>INVESTIGATIONS:</strong>
          {summary.investigations.length > 0 ? (
            <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
              {summary.investigations.map((inv, idx) => (
                <li key={idx}>
                  {inv.date || '—'} — <strong>{inv.modality}:</strong> {inv.keyFindings} ({inv.remarks || '—'})
                </li>
              ))}
            </ul>
          ) : (
            <div>Nil</div>
          )}
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>PROCEDURE / SURGERY PERFORMED:</strong>
          <div>{summary.proceduresPerformed || 'Nil'}</div>
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>COURSE IN THE HOSPITAL:</strong>
          <div style={{ whiteSpace: 'pre-wrap' }}>{summary.hospitalCourse || '—'}</div>
        </div>
        <div style={{ marginBottom: 10 }}>
          <strong>CONDITION AT DISCHARGE:</strong>
          <div>
            {summary.clinicalStatus} ({summary.mobilityStatus}). Vitals: Pulse {summary.dischargeVitals.pulse || '—'}/min, BP{' '}
            {summary.dischargeVitals.bp || '—'} mmHg, Temp {summary.dischargeVitals.tempF || '—'} °F, SpO2{' '}
            {summary.dischargeVitals.spo2 || '—'}%.
          </div>
        </div>

        <div style={{ marginBottom: 10 }}>
          <strong>ADVICE &amp; MEDICATIONS ON DISCHARGE:</strong>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 4, fontSize: 11 }}>
            <thead>
              <tr style={{ background: '#f3f4f6' }}>
                <th style={{ border: '1px solid #374151', padding: '4px 6px', textAlign: 'left' }}>S.No</th>
                <th style={{ border: '1px solid #374151', padding: '4px 6px', textAlign: 'left' }}>Medicine Name (Generic / Brand)</th>
                <th style={{ border: '1px solid #374151', padding: '4px 6px', textAlign: 'left' }}>Dose</th>
                <th style={{ border: '1px solid #374151', padding: '4px 6px', textAlign: 'left' }}>Frequency</th>
                <th style={{ border: '1px solid #374151', padding: '4px 6px', textAlign: 'left' }}>Duration</th>
                <th style={{ border: '1px solid #374151', padding: '4px 6px', textAlign: 'left' }}>Instructions</th>
              </tr>
            </thead>
            <tbody>
              {summary.medications.length > 0 ? (
                summary.medications.map((m, i) => (
                  <tr key={i}>
                    <td style={{ border: '1px solid #374151', padding: '4px 6px' }}>{i + 1}</td>
                    <td style={{ border: '1px solid #374151', padding: '4px 6px' }}>{m.genericBrandName}</td>
                    <td style={{ border: '1px solid #374151', padding: '4px 6px' }}>{m.strength}</td>
                    <td style={{ border: '1px solid #374151', padding: '4px 6px' }}>{m.frequencyTiming}</td>
                    <td style={{ border: '1px solid #374151', padding: '4px 6px' }}>{m.duration}</td>
                    <td style={{ border: '1px solid #374151', padding: '4px 6px' }}>{m.instructions}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} style={{ border: '1px solid #374151', padding: '6px', textAlign: 'center' }}>
                    No discharge medications listed.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div style={{ marginBottom: 8 }}>
          <strong>Stopped / Modified Home Medications:</strong> {summary.stoppedHomeMeds || 'None'}
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>DIET, ACTIVITY &amp; GENERAL INSTRUCTIONS:</strong>
          <div>
            {summary.dietLifestyleAdvice || '—'} {summary.activityWoundCare ? `| ${summary.activityWoundCare}` : ''}
          </div>
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>WHEN TO SEEK URGENT MEDICAL HELP (RED-FLAG SIGNS):</strong>
          <div>{summary.redFlagSigns || '—'}</div>
        </div>
        <div style={{ marginBottom: 18 }}>
          <strong>FOLLOW-UP DETAILS:</strong>
          <div>
            Review on {fmtDateTime(summary.followUpDateTime)} — {summary.followUpDepartmentHelpline || '—'}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginTop: 28, fontSize: 11 }}>
          <div style={{ borderTop: '1px solid #111827', paddingTop: 4 }}>
            <strong>Prepared By (Medical Officer)</strong>
            <div>{summary.preparedByName || '—'}</div>
            <div>Reg. No: {summary.preparedByRegNo || '—'}</div>
          </div>
          <div style={{ borderTop: '1px solid #111827', paddingTop: 4 }}>
            <strong>Treating Consultant</strong>
            <div>{summary.verifiedByName || summary.treatingDoctorName || '—'}</div>
            <div>Reg. No: {summary.verifiedByRegNo || summary.treatingDoctorRegNo || '—'}</div>
          </div>
          <div style={{ borderTop: '1px solid #111827', paddingTop: 4 }}>
            <strong>Patient / Attendant Sign</strong>
            <div>Instructions explained &amp; understood</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="print-sheet" style={{ fontSize: 11.5, lineHeight: 1.42, color: '#0f172a' }}>
      {/* NABH Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          borderBottom: '2.5px solid #1e3a8a',
          paddingBottom: 10,
          marginBottom: 8,
        }}
      >
        <div>
          <div style={{ fontSize: 18, fontWeight: 800, color: '#1e3a8a' }}>{hospitalName}</div>
          <div style={{ fontSize: 10.5, color: '#475569' }}>
            {clinic.address} | Reg No: {clinic.establishmentRegNumber || '—'}
          </div>
          <div style={{ fontSize: 10.5, color: '#475569' }}>
            24x7 Emergency Helpline: {clinic.contactNumber}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#1e3a8a' }}>{TEMPLATE_TITLES[summary.templateId]}</div>
          <div
            style={{
              display: 'inline-block',
              marginTop: 3,
              padding: '2px 8px',
              background: '#e0f2fe',
              color: '#0369a1',
              borderRadius: 4,
              fontSize: 10,
              fontWeight: 700,
            }}
          >
            {TEMPLATE_BADGES[summary.templateId]}
          </div>
          <div style={{ fontSize: 10, color: '#475569', marginTop: 3 }}>
            Doc Control No: <strong>{summary.docControlNo || 'HOSP/MRD/DS/01'}</strong> | ID: <strong>{summary.id}</strong>
          </div>
        </div>
      </div>

      {/* Section 1: Demographics */}
      <SectionBanner title="1. Patient Demographics &amp; Encounter Details" />
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
        <tbody>
          <tr>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Patient Name:</strong> {patientName}
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Age / Sex:</strong> {ageSex}
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>UHID:</strong> {summary.patientMrn}
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>IPD / Episode No:</strong> {summary.ipdNo || '—'}
            </td>
          </tr>
          <tr>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>ABHA Number:</strong> {summary.abhaNumber || '—'}
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Blood Group:</strong> {summary.bloodGroup || '—'}
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Ward / Bed No:</strong> {summary.wardBedNo || '—'}
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>MLC Status:</strong>{' '}
              <Checkbox checked={summary.mlcStatus === 'Non-MLC'} label="Non-MLC" />
              <Checkbox checked={summary.mlcStatus === 'MLC'} label={`MLC: ${summary.mlcNo || '—'}`} />
            </td>
          </tr>
          <tr>
            <td colSpan={2} style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Address &amp; Contact:</strong> {addressContact}
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Payer / TPA:</strong> {summary.payerTpa || 'Cash'}
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Pre-Auth / Policy ID:</strong> {summary.preAuthPolicyId || '—'}
            </td>
          </tr>
          <tr>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Admission Date &amp; Time:</strong> {fmtDateTime(summary.admissionDateTime)}
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Discharge Date &amp; Time:</strong> {fmtDateTime(summary.dischargeDateTime)}
            </td>
            <td colSpan={2} style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Treating Consultant &amp; Dept:</strong> {summary.treatingDoctorName || '—'} (
              {summary.treatingDoctorRegNo || 'Reg —'} | {summary.department || 'General'})
            </td>
          </tr>
          <tr>
            <td colSpan={4} style={{ border: '1px solid #cbd5e1', padding: '5px 6px' }}>
              <strong>Type of Discharge (AAC.12):</strong>{' '}
              <Checkbox checked={summary.dischargeType === 'Routine / Planned'} label="Routine / Planned Discharge" />
              <Checkbox checked={summary.dischargeType === 'LAMA / DAMA'} label="LAMA / DAMA" />
              <Checkbox checked={summary.dischargeType === 'Referred / Transferred'} label="Referred / Transferred" />
              <Checkbox checked={summary.dischargeType === 'Death Summary'} label="Death Summary" />
            </td>
          </tr>
        </tbody>
      </table>

      {/* Allergies Banner */}
      <div
        style={{
          marginTop: 6,
          padding: '5px 8px',
          border: '1px solid #fca5a5',
          background: '#fef2f2',
          color: '#991b1b',
          borderRadius: 4,
          fontSize: 11,
        }}
      >
        <strong>KNOWN ALLERGIES &amp; ADVERSE DRUG REACTIONS (ADR):</strong>{' '}
        <Checkbox checked={summary.allergiesStatus === 'NKDA'} label="No Known Drug/Food Allergies (NKDA)" />
        <Checkbox
          checked={summary.allergiesStatus === 'Yes'}
          label={`Yes: ${summary.allergiesStatus === 'Yes' ? summary.allergiesDetails || 'Specified' : '—'}`}
        />
      </div>

      {/* Section 2: Diagnosis & Clinical Presentation */}
      <SectionBanner title="2. Diagnosis &amp; Clinical Presentation" />
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
        <tbody>
          <tr>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px', width: '50%' }}>
              <strong>Provisional Diagnosis at Admission:</strong>
              <div>{summary.provisionalDiagnosis || '—'}</div>
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px', width: '50%' }}>
              <strong>Final Diagnosis at Discharge (ICD-10):</strong>
              <div>
                {summary.finalDiagnosis || '—'} {summary.icd10Code ? `(ICD-10: ${summary.icd10Code})` : ''}
              </div>
            </td>
          </tr>
          <tr>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Presenting Complaints &amp; Duration:</strong>
              <div>{summary.presentingComplaints || '—'}</div>
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Relevant Past Medical, Surgical &amp; Family History:</strong>
              <div>{summary.pastHistory || '—'}</div>
            </td>
          </tr>
          <tr>
            <td colSpan={2} style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Key Clinical &amp; Physical Examination Findings on Admission:</strong>{' '}
              {summary.admissionExamFindings || '—'}
              <div style={{ marginTop: 3 }}>
                <strong>Admission Vitals:</strong> Temp: {summary.admissionVitals.tempF || '—'} °F | Pulse:{' '}
                {summary.admissionVitals.pulse || '—'} /min | BP: {summary.admissionVitals.bp || '—'} mmHg | RR:{' '}
                {summary.admissionVitals.rr || '—'} /min | SpO2: {summary.admissionVitals.spo2 || '—'} % on{' '}
                {summary.admissionVitals.oxygenSupport || 'Room Air'}
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Section 3: Key Investigations */}
      <SectionBanner title="3. Key Investigations &amp; Diagnostic Summary" />
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
        <thead>
          <tr style={{ background: '#f1f5f9' }}>
            <th style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'left', width: '15%' }}>Date</th>
            <th style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'left', width: '28%' }}>
              Investigation / Modality
            </th>
            <th style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'left' }}>Key Findings / Values</th>
            <th style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'left', width: '18%' }}>
              Reference / Remarks
            </th>
          </tr>
        </thead>
        <tbody>
          {summary.investigations.length > 0 ? (
            summary.investigations.map((inv, idx) => (
              <tr key={idx}>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>{inv.date || '—'}</td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>{inv.modality}</td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>{inv.keyFindings}</td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>{inv.remarks || '—'}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={4} style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center', color: '#64748b' }}>
                No investigations recorded.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* Section 4: Hospital Course & Procedures */}
      <SectionBanner title="4. Course in Hospital &amp; Procedures Performed" />
      <div style={{ border: '1px solid #cbd5e1', padding: '6px 8px', fontSize: 11 }}>
        <div style={{ marginBottom: 4 }}>
          <strong>Operative / Therapeutic Procedures:</strong> {summary.proceduresPerformed || 'Nil (Managed conservatively)'}
        </div>
        <div>
          <strong>Hospital Course &amp; Treatment Given:</strong>
          <div style={{ whiteSpace: 'pre-wrap', marginTop: 2 }}>{summary.hospitalCourse || '—'}</div>
        </div>
      </div>

      {/* Specialty Section when applicable */}
      {summary.templateId === 'SURGICAL_POSTOP' && summary.surgicalDetails && (
        <>
          <SectionBanner title="4A. Surgical &amp; Implant Traceability Details" />
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
            <tbody>
              <tr>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Surgery Date &amp; Time:</strong> {fmtDateTime(summary.surgicalDetails.surgeryDateTime)}
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Anatomical Site / Side:</strong> {summary.surgicalDetails.anatomicalSite || '—'}
                </td>
              </tr>
              <tr>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Surgeon &amp; Anesthetist:</strong> {summary.surgicalDetails.surgeonName || '—'} /{' '}
                  {summary.surgicalDetails.anesthetistName || '—'}
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Anesthesia Type:</strong> {summary.surgicalDetails.anesthesiaType || '—'}
                </td>
              </tr>
              <tr>
                <td colSpan={2} style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Intra-Op Findings:</strong> {summary.surgicalDetails.intraOpFindings || '—'}
                </td>
              </tr>
              <tr>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Implant Name / Serial No.:</strong> {summary.surgicalDetails.implantName || 'Nil'}{' '}
                  {summary.surgicalDetails.implantSerialNo ? `(${summary.surgicalDetails.implantSerialNo})` : ''}
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Histopathology / Biopsy:</strong> {summary.surgicalDetails.histopathologySent || 'No'}
                </td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      {summary.templateId === 'MATERNITY_NEONATAL' && summary.maternityDetails && (
        <>
          <SectionBanner title="4A. Obstetric &amp; Neonatal Summary" />
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
            <tbody>
              <tr>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Obstetric History (G/P/A/L):</strong> {summary.maternityDetails.obstetricHistory || '—'}
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Gestational Age:</strong> {summary.maternityDetails.gestationWeeks || '—'} Weeks
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Mode of Delivery:</strong> {summary.maternityDetails.deliveryMode || '—'}
                </td>
              </tr>
              <tr>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Delivery Date &amp; Time:</strong> {fmtDateTime(summary.maternityDetails.deliveryDateTime)}
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Indication / Placenta:</strong> {summary.maternityDetails.deliveryIndication || '—'} /{' '}
                  {summary.maternityDetails.placentaStatus || 'Complete'}
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Perineal / Stitch Notes:</strong> {summary.maternityDetails.perinealTear || '—'}
                </td>
              </tr>
              <tr>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Newborn Sex &amp; Birth Weight:</strong> {summary.maternityDetails.babySex || '—'} /{' '}
                  {summary.maternityDetails.birthWeightKg || '—'} kg
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Apgar (1 min / 5 min):</strong> {summary.maternityDetails.apgar1Min || '—'} /{' '}
                  {summary.maternityDetails.apgar5Min || '—'}
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Resuscitation / Breastfeeding:</strong> {summary.maternityDetails.resuscitationRequired || 'No'} /{' '}
                  {summary.maternityDetails.breastfeedingInitiatedHours || '—'} hrs
                </td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      {summary.templateId === 'DAYCARE_SHORT_STAY' && summary.daycareDetails && (
        <>
          <SectionBanner title="4A. Daycare / Short-Stay (&lt;24h) Unit Details" />
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
            <tbody>
              <tr>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Daycare Unit Type:</strong> {summary.daycareDetails.unitType || '—'}
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Time In / Time Out:</strong> {summary.daycareDetails.timeIn || '—'} to{' '}
                  {summary.daycareDetails.timeOut || '—'}
                </td>
              </tr>
              <tr>
                <td colSpan={2} style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Session / Procedure Specifics:</strong> {summary.daycareDetails.sessionSpecifics || '—'}
                </td>
              </tr>
              <tr>
                <td colSpan={2} style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Post-Procedure Recovery Status:</strong> {summary.daycareDetails.postProcedureRecovery || '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      {summary.templateId === 'EMERGENCY_ICU' && summary.emergencyIcuDetails && (
        <>
          <SectionBanner title="4A. Emergency &amp; Critical Care Summary" />
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
            <tbody>
              <tr>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Mode of Arrival:</strong> {summary.emergencyIcuDetails.arrivalMode || '—'}
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Triage Category:</strong> {summary.emergencyIcuDetails.triageCategory || '—'}
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>GCS Score:</strong> {summary.emergencyIcuDetails.gcsScore || '—'}
                </td>
              </tr>
              <tr>
                <td colSpan={3} style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>Emergency Stabilization Measures:</strong>{' '}
                  {summary.emergencyIcuDetails.stabilizationMeasures || '—'}
                </td>
              </tr>
              <tr>
                <td colSpan={3} style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                  <strong>System-Wise ICU Course (Resp / CVS / CNS / GI / ID):</strong>{' '}
                  {summary.emergencyIcuDetails.systemWiseCourse || '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      {/* Section 5: Condition at Discharge */}
      <SectionBanner title="5. Condition at Discharge &amp; Discharge Vitals" />
      <div style={{ border: '1px solid #cbd5e1', padding: '5px 8px', fontSize: 11 }}>
        <div style={{ marginBottom: 4 }}>
          <strong>Clinical Status:</strong>{' '}
          <Checkbox
            checked={summary.clinicalStatus === 'Afebrile & Hemodynamically Stable'}
            label="Afebrile & Hemodynamically Stable"
          />
          <Checkbox checked={summary.clinicalStatus === 'Improved'} label="Improved" />
          <Checkbox checked={summary.clinicalStatus === 'Unchanged'} label="Unchanged" />
          <Checkbox checked={summary.clinicalStatus === 'Critical'} label="Critical (LAMA/Transfer)" />
        </div>
        <div style={{ marginBottom: 4 }}>
          <strong>Functional / Mobility Status:</strong>{' '}
          <Checkbox checked={summary.mobilityStatus === 'Independent'} label="Independent" />
          <Checkbox checked={summary.mobilityStatus === 'Assisted'} label="Assisted" />
          <Checkbox checked={summary.mobilityStatus === 'Bedbound'} label="Bedbound" />
        </div>
        <div>
          <strong>Discharge Vitals:</strong> Temp: {summary.dischargeVitals.tempF || '—'} °F | Pulse:{' '}
          {summary.dischargeVitals.pulse || '—'} /min | BP: {summary.dischargeVitals.bp || '—'} mmHg | RR:{' '}
          {summary.dischargeVitals.rr || '—'} /min | SpO2: {summary.dischargeVitals.spo2 || '—'} % | Pain Score (0-10):{' '}
          {summary.dischargeVitals.painScore || '0'}
        </div>
      </div>

      {/* Section 6: Discharge Medications */}
      <SectionBanner title="6. Discharge Medications &amp; Medication Reconciliation (NABH MOM &amp; AAC.13)" />
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
        <thead>
          <tr style={{ background: '#f1f5f9' }}>
            <th style={{ border: '1px solid #cbd5e1', padding: '4px 6px', width: '5%' }}>#</th>
            <th style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'left' }}>Generic &amp; Brand Name</th>
            <th style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'left' }}>Strength</th>
            <th style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'left' }}>Route</th>
            <th style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'left' }}>Frequency &amp; Timing</th>
            <th style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'left' }}>Duration</th>
            <th style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'left' }}>Special Instructions</th>
          </tr>
        </thead>
        <tbody>
          {summary.medications.length > 0 ? (
            summary.medications.map((m, idx) => (
              <tr key={idx}>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'center' }}>{idx + 1}</td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>{m.genericBrandName}</td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>{m.strength}</td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>{m.route}</td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>{m.frequencyTiming}</td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>{m.duration}</td>
                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>{m.instructions}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={7} style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center', color: '#64748b' }}>
                No medications prescribed at discharge.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <div style={{ border: '1px solid #cbd5e1', borderTop: 'none', padding: '4px 6px', fontSize: 11 }}>
        <strong>Pre-Admission Medications Stopped / Held (Medication Reconciliation):</strong>{' '}
        {summary.stoppedHomeMeds || 'None'}
      </div>

      {/* Section 7: Post-Discharge Care Plan */}
      <SectionBanner title="7. Post-Discharge Care Plan, Red-Flag Warning Signs &amp; Follow-Up (AAC.13)" />
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
        <tbody>
          <tr>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px', width: '50%' }}>
              <strong>Dietary &amp; Lifestyle Advice:</strong>
              <div>{summary.dietLifestyleAdvice || '—'}</div>
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px', width: '50%' }}>
              <strong>Activity, Wound Care &amp; Device Instructions:</strong>
              <div>{summary.activityWoundCare || '—'}</div>
            </td>
          </tr>
          <tr>
            <td colSpan={2} style={{ border: '1px solid #f59e0b', background: '#fffbeb', padding: '5px 8px' }}>
              <strong style={{ color: '#b45309' }}>WHEN TO SEEK URGENT MEDICAL CARE (RED-FLAG SYMPTOMS):</strong>
              <div>{summary.redFlagSigns || '—'}</div>
            </td>
          </tr>
          <tr>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>Scheduled Follow-Up Date &amp; Time:</strong> {fmtDateTime(summary.followUpDateTime)}
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px' }}>
              <strong>OPD Dept / Consultant &amp; Helpline:</strong> {summary.followUpDepartmentHelpline || '—'}
            </td>
          </tr>
          <tr>
            <td colSpan={2} style={{ border: '1px solid #cbd5e1', padding: '5px 6px' }}>
              <strong>Documents Handed Over at Discharge:</strong>{' '}
              <Checkbox checked={summary.documentsHandedOver.originalSummary} label="Original Discharge Summary" />
              <Checkbox checked={summary.documentsHandedOver.labReports} label="Lab & Radiology Reports" />
              <Checkbox checked={summary.documentsHandedOver.implantCard} label="Implant/Stent Sticker & Card" />
              <Checkbox checked={summary.documentsHandedOver.finalBill} label="Final Bill" />
            </td>
          </tr>
        </tbody>
      </table>

      {/* Sign-off Block */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 10, fontSize: 11 }}>
        <tbody>
          <tr>
            <td style={{ border: '1px solid #cbd5e1', padding: '8px', width: '33%', verticalAlign: 'top' }}>
              <strong>Prepared By (Resident / Nurse / MO):</strong>
              <div style={{ marginTop: 6 }}>Name: {summary.preparedByName || '—'}</div>
              <div>Reg. No.: {summary.preparedByRegNo || '—'}</div>
              <div style={{ marginTop: 18, borderTop: '1px dashed #94a3b8', paddingTop: 2 }}>Signature, Date &amp; Time</div>
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '8px', width: '33%', verticalAlign: 'top' }}>
              <strong>Verified &amp; Approved By (Consultant):</strong>
              <div style={{ marginTop: 6 }}>Name: {summary.verifiedByName || summary.treatingDoctorName || '—'}</div>
              <div>Reg. No.: {summary.verifiedByRegNo || summary.treatingDoctorRegNo || '—'}</div>
              <div style={{ marginTop: 18, borderTop: '1px dashed #94a3b8', paddingTop: 2 }}>Signature &amp; Stamp</div>
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '8px', width: '34%', verticalAlign: 'top' }}>
              <strong>Patient / Attendant Acknowledgment (AAC.13):</strong>
              <div style={{ fontSize: 10, color: '#475569', marginTop: 4 }}>
                Discharge medications, diet, red-flag signs &amp; follow-up explained in my understood language.
              </div>
              <div style={{ marginTop: 14, borderTop: '1px dashed #94a3b8', paddingTop: 2 }}>Name, Relation &amp; Sign</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};
