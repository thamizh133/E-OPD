import React, { useState } from 'react';
import { Activity, AlertTriangle, ArrowRight, Eye, HeartPulse, Plus, Search, Stethoscope, UserPlus } from '../components/Icons';
import { CenterModal } from '../components/CenterModal';
import { useConfirm } from '../components/ConfirmDialog';
import { DiseaseHistoryEditor } from '../components/DiseaseHistoryEditor';
import { PatientClinicalDossier } from '../components/PatientClinicalDossier';
import { SearchableSelect } from '../components/SearchableSelect';
import { useEopd } from '../context/EopdContext';
import { canCreate, canEdit, isPageAllowedForRole } from '../data/rbac';
import { DEFAULT_DISEASE_HISTORY_TEMPLATE } from '../data/seed';
import {
  canActorEditRecord,
  canDoctorAttendVisit,
  computeBmi,
  formatClinicalDateTime,
  formatLabStatusLabel,
  formatShortClinicalDate,
  isVisitAttended,
} from '../utils/clinical';
import { DiseaseHistoryEntry, Patient, VisitEntry } from '../types/eopd';

export const NewPatientSignupPage: React.FC = () => {
  const { currentRole, registerPatient, navigate } = useEopd();
  const allowed = canCreate(currentRole, 'patient_profile');

  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [address, setAddress] = useState('');
  const [govIdOptional, setGovIdOptional] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [differentlyAbled, setDifferentlyAbled] = useState(false);
  const [allergies, setAllergies] = useState('');
  const [history, setHistory] = useState<DiseaseHistoryEntry[]>(() =>
    DEFAULT_DISEASE_HISTORY_TEMPLATE.map((d) => ({ ...d }))
  );
  const [createdMrn, setCreatedMrn] = useState('');
  const weightNum = Number(weightKg) || 0;
  const heightNum = Number(heightCm) || 0;
  const bmiInfo = weightNum > 0 && heightNum > 0 ? computeBmi(weightNum, heightNum) : null;

  const resetSignupForm = () => {
    setName('');
    setDob('');
    setAge('');
    setSex('Male');
    setAddress('');
    setGovIdOptional('');
    setPhoneNumber('');
    setHeightCm('');
    setWeightKg('');
    setDifferentlyAbled(false);
    setAllergies('');
    setHistory(DEFAULT_DISEASE_HISTORY_TEMPLATE.map((d) => ({ ...d })));
    setCreatedMrn('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowed) return;
    const pt = registerPatient({
      name,
      dob,
      age: Number(age) || 0,
      sex,
      address,
      govIdOptional,
      phoneNumber,
      heightCm: heightNum,
      weightKg: weightNum,
      differentlyAbled,
      allergies,
      diseaseHistory: history,
    });
    setCreatedMrn(pt.mrn);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Patient New Entry (New Registration)</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Generates a unique MRN number on save.
            </p>
          </div>
          <span className="badge flow-badge-NURSE">NURSE / DOCTOR</span>
        </div>

        {!allowed && (
          <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, marginBottom: 12 }}>
            Your active role ({currentRole}) has READ/NONE access to Patient Registration. Switch to NURSE, DOCTOR, or ADMIN.
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid">
            <div className="field">
              <label>Name<span className="req">*</span></label>
              <input required disabled={!allowed} value={name} onChange={(e) => setName(e.target.value)} placeholder="Patient full name" />
            </div>
            <div className="field">
              <label>Date of Birth (Default Portal Password)<span className="req">*</span></label>
              <input
                type="date"
                required
                disabled={!allowed}
                value={dob}
                onChange={(e) => {
                  const val = e.target.value;
                  setDob(val);
                  if (val) {
                    const y = Number(val.slice(0, 4));
                    if (y > 1900) setAge(String(Math.max(0, new Date().getFullYear() - y)));
                  }
                }}
              />
            </div>
            <div className="field">
              <label>Age<span className="req">*</span></label>
              <input type="number" min={0} max={130} required disabled={!allowed} value={age} onChange={(e) => setAge(e.target.value)} placeholder="e.g. 30" />
            </div>
            <div className="field">
              <label>Sex<span className="req">*</span></label>
              <select disabled={!allowed} value={sex} onChange={(e) => setSex(e.target.value as Patient['sex'])}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="field">
              <label>Address<span className="req">*</span></label>
              <input required disabled={!allowed} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, City" />
            </div>
            <div className="field">
              <label>Government ID Number (Optional)</label>
              <input disabled={!allowed} value={govIdOptional} onChange={(e) => setGovIdOptional(e.target.value)} placeholder="Aadhaar / PAN / Optional" />
            </div>
            <div className="field">
              <label>Phone Number<span className="req">*</span></label>
              <input type="tel" minLength={7} required disabled={!allowed} value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="10-digit mobile" />
            </div>
            <div className="field">
              <label>Height (cm)<span className="req">*</span></label>
              <input type="number" min={20} max={260} required disabled={!allowed} value={heightCm} onChange={(e) => setHeightCm(e.target.value)} placeholder="e.g. 165" />
            </div>
            <div className="field">
              <label>Weight (kg)<span className="req">*</span></label>
              <input type="number" min={1} max={350} step="0.1" required disabled={!allowed} value={weightKg} onChange={(e) => setWeightKg(e.target.value)} placeholder="e.g. 65" />
            </div>
            <div className="field">
              <label>Differently Abled</label>
              <select disabled={!allowed} value={differentlyAbled ? 'yes' : 'no'} onChange={(e) => setDifferentlyAbled(e.target.value === 'yes')}>
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </div>
            <div className="field">
              <label>Known Drug Allergies (comma-separated)</label>
              <input
                disabled={!allowed}
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="e.g. Penicillin, Sulfa, Iodine (or leave blank)"
              />
            </div>
            <div className="field">
              <label>Calculated BMI (ICMR/Asia-Pacific)</label>
              <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-muted)', border: '1px solid var(--border-subtle)', fontSize: 13 }}>
                {bmiInfo ? (
                  <>
                    <strong>{bmiInfo.bmi} kg/m²</strong> ({bmiInfo.category})
                  </>
                ) : (
                  <span style={{ color: 'var(--text-muted)' }}>Enter height &amp; weight</span>
                )}
              </div>
            </div>
          </div>

          <DiseaseHistoryEditor value={history} onChange={setHistory} disabled={!allowed} />

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="submit" disabled={!allowed} className="btn btn-primary">
              <UserPlus size={15} /> Save & Generate MRN Number
            </button>
            <button type="button" className="btn btn-sm" onClick={resetSignupForm}>
              Reset Form
            </button>
            <span className="req-note" style={{ marginTop: 0 }}>Fields marked with <span className="req">*</span> are required.</span>
            {createdMrn && (
              <>
                <span className="badge flow-badge-DOCTOR" style={{ padding: '7px 12px' }}>
                  Generated MRN: {createdMrn}
                </span>
                <button
                  type="button"
                  className="btn flow-badge-NURSE"
                  onClick={() => navigate('Existing_Patient_Details_page')}
                >
                  Patient Details Page
                </button>
                {isPageAllowedForRole(currentRole, 'Patient_Vitals_page') && (
                  <button
                    type="button"
                    className="btn flow-badge-NURSE"
                    onClick={() => navigate('Patient_Vitals_page')}
                  >
                    Proceed to Patient Vitals Page <ArrowRight size={14} />
                  </button>
                )}
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export const ExistingPatientDetailsPage: React.FC = () => {
  const {
    loggedInUser,
    currentRole,
    patients,
    selectedPatientMrn,
    setSelectedPatientMrn,
    updatePatient,
    globalSearch,
    navigate,
  } = useEopd();

  const [localQuery, setLocalQuery] = useState('');
  const query = (localQuery || globalSearch).trim().toLowerCase();
  const filtered = patients.filter(
    (p) => !query || `${p.mrn} ${p.name} ${p.phoneNumber}`.toLowerCase().includes(query)
  );
  const activePatient = patients.find((p) => p.mrn === selectedPatientMrn) || filtered[0] || null;
  const editable = canEdit(currentRole, 'patient_profile');
  const confirm = useConfirm();
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);

  return (
    <div className="patient-details-layout">
      <div className="card patient-list-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
          <h2 style={{ margin: 0, fontSize: 17 }}>Patients ({filtered.length})</h2>
          {isPageAllowedForRole(currentRole, 'New_Patient_Signup_page') && (
            <button className="btn btn-sm flow-badge-NURSE" onClick={() => navigate('New_Patient_Signup_page')}>
              <Plus size={14} /> New Patient
            </button>
          )}
        </div>

        <div style={{ position: 'relative', marginBottom: 12, flexShrink: 0 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder="Search MRN, Name, or Phone..."
            style={{ width: '100%', padding: '8px 10px 8px 30px', borderRadius: 8, border: '1px solid var(--border-strong)' }}
          />
        </div>

        <div className="patient-list-scroll">
          {filtered.map((p) => {
            const isSelected = p.mrn === activePatient?.mrn;
            const activeCount = p.diseaseHistory.filter((d) => d.active).length;
            return (
              <div
                key={p.mrn}
                onClick={() => setSelectedPatientMrn(p.mrn)}
                style={{
                  border: `1px solid ${isSelected ? '#0f172a' : 'var(--border-subtle)'}`,
                  background: isSelected ? 'var(--bg-muted)' : '#ffffff',
                  borderRadius: 8,
                  padding: '10px 12px',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <strong style={{ fontSize: 13.5 }}>{p.name}</strong>
                  <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)' }}>{p.mrn}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                  {p.age}y / {p.sex} · {p.phoneNumber}
                </div>
                {activeCount > 0 && (
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
                    History: {p.diseaseHistory.filter((d) => d.active).map((d) => d.disease).join(', ')}
                  </div>
                )}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 4px' }}>
              No matching patients found.
            </div>
          )}
        </div>
      </div>

      <div className="patient-dossier-panel">
        {activePatient ? (
          <PatientClinicalDossier
            patient={activePatient}
            editable={editable}
            onEditPatient={(p) => setEditingPatient(p)}
          />
        ) : (
          <div className="card">
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>Select or register a patient to view all clinic records.</p>
          </div>
        )}
      </div>

      <CenterModal
        open={Boolean(editingPatient && editable && canActorEditRecord(loggedInUser, editingPatient))}
        title={editingPatient ? `Edit Patient — ${editingPatient.name}` : 'Edit Patient'}
        badge={editingPatient ? <span className="badge">{editingPatient.mrn}</span> : undefined}
        onClose={() => setEditingPatient(null)}
      >
        {editingPatient && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await confirm({
                title: 'Update Patient Details',
                message: `Save updated profile details for ${editingPatient.name} (${editingPatient.mrn})?`,
                confirmLabel: 'Confirm Update',
                variant: 'primary',
              });
              if (!ok) return;
              updatePatient({
                ...editingPatient,
                name: editingPatient.name.trim(),
                phoneNumber: editingPatient.phoneNumber.trim(),
                address: editingPatient.address.trim(),
              });
              setEditingPatient(null);
            }}
          >
            <div className="form-grid">
              <div className="field">
                <label>Patient Name<span className="req">*</span></label>
                <input
                  required
                  value={editingPatient.name}
                  onChange={(e) => setEditingPatient({ ...editingPatient, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Date of Birth</label>
                <input
                  type="date"
                  value={editingPatient.dob}
                  onChange={(e) => setEditingPatient({ ...editingPatient, dob: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Age<span className="req">*</span></label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  required
                  value={editingPatient.age}
                  onChange={(e) => setEditingPatient({ ...editingPatient, age: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label>Sex<span className="req">*</span></label>
                <select
                  value={editingPatient.sex}
                  onChange={(e) => setEditingPatient({ ...editingPatient, sex: e.target.value as 'Male' | 'Female' | 'Other' })}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="field">
                <label>Phone Number<span className="req">*</span></label>
                <input
                  required
                  value={editingPatient.phoneNumber}
                  onChange={(e) => setEditingPatient({ ...editingPatient, phoneNumber: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Gov ID (Optional)</label>
                <input
                  value={editingPatient.govIdOptional || ''}
                  onChange={(e) => setEditingPatient({ ...editingPatient, govIdOptional: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Height (cm)</label>
                <input
                  type="number"
                  min={30}
                  max={250}
                  value={editingPatient.heightCm}
                  onChange={(e) => setEditingPatient({ ...editingPatient, heightCm: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label>Weight (kg)</label>
                <input
                  type="number"
                  min={1}
                  max={300}
                  step="0.1"
                  value={editingPatient.weightKg}
                  onChange={(e) => setEditingPatient({ ...editingPatient, weightKg: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label>Allergies</label>
                <input
                  value={editingPatient.allergies}
                  onChange={(e) => setEditingPatient({ ...editingPatient, allergies: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Differently Abled</label>
                <select
                  value={editingPatient.differentlyAbled ? 'yes' : 'no'}
                  onChange={(e) => setEditingPatient({ ...editingPatient, differentlyAbled: e.target.value === 'yes' })}
                >
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
                </select>
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Address</label>
                <input
                  value={editingPatient.address}
                  onChange={(e) => setEditingPatient({ ...editingPatient, address: e.target.value })}
                />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <DiseaseHistoryEditor
                  value={editingPatient.diseaseHistory}
                  onChange={(next) => setEditingPatient({ ...editingPatient, diseaseHistory: next })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button type="submit" className="btn btn-sm btn-primary">
                Save Changes
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setEditingPatient(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </CenterModal>
    </div>
  );
};

export const PatientVitalsPage: React.FC = () => {
  const {
    currentRole,
    patients,
    staff,
    createOrUpdateVisit,
    navigate,
  } = useEopd();

  const allowed = canCreate(currentRole, 'patient_vitals');
  const doctors = staff.filter((s) => s.role === 'DOCTOR');

  const [patientMrn, setPatientMrn] = useState('');
  const pt = patients.find((p) => p.mrn === patientMrn) || null;

  const [tempF, setTempF] = useState('');
  const [spo2, setSpo2] = useState('');
  const [pr, setPr] = useState('');
  const [bp, setBp] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [complaints, setComplaints] = useState('');
  const [doctorId, setDoctorId] = useState('');

  const tempNum = Number(tempF) || 0;
  const spo2Num = Number(spo2) || 0;
  const prNum = Number(pr) || 0;
  const weightNum = Number(weightKg) || 0;
  const heightNum = Number(heightCm) || 0;
  const sysBp = Number(bp.split('/')[0] || 0);
  const visitBmi = weightNum > 0 && heightNum > 0 ? computeBmi(weightNum, heightNum) : null;

  const isAbnormal =
    (tempF !== '' && tempNum >= 100.4) ||
    (spo2 !== '' && spo2Num < 94) ||
    (pr !== '' && prNum > 110) ||
    (bp !== '' && sysBp >= 145);

  const resetVitalsForm = () => {
    setPatientMrn('');
    setDoctorId('');
    setTempF('');
    setSpo2('');
    setPr('');
    setBp('');
    setWeightKg('');
    setHeightCm('');
    setComplaints('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowed || !pt || !doctorId) return;
    createOrUpdateVisit({
      patientMrn: pt.mrn,
      tempF: tempNum,
      spo2: spo2Num,
      pr: prNum,
      bp,
      weightKg: weightNum,
      heightCm: heightNum,
      complaints: complaints || 'General OPD consultation',
      triagePriority: isAbnormal ? 'Urgent' : 'Normal',
      triageCriteria: isAbnormal ? 'Abnormal Vitals Detected' : 'Standard OPD',
      stage: 'Vitals_Recorded',
      assignedDoctorId: doctorId,
    });
    resetVitalsForm();
    navigate('Patient_Triage_page');
  };

  return (
    <div className="card" style={{ maxWidth: 820 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Patient Vitals & Complaints (Visit Entry)</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Records Temp, SpO2, PR, BP, Weight, Height and routes the patient to Triage.
          </p>
        </div>
        <span className="badge flow-badge-NURSE">
          <HeartPulse size={12} /> VITALS
        </span>
      </div>

      {isAbnormal && (
        <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, marginBottom: 12, whiteSpace: 'normal' }}>
          <AlertTriangle size={14} /> Warning / Alert Dialogue: Abnormal vital signs detected — will auto-flag Urgent in Triage!
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-grid">
          <div className="field">
            <label>Patient (MRN)<span className="req">*</span></label>
            <SearchableSelect
              required
              disabled={!allowed}
              value={patientMrn}
              onChange={setPatientMrn}
              placeholder="-- Select Patient --"
              searchPlaceholder="Search patient by Name, MRN, or Phone..."
              options={patients.map((p) => ({
                value: p.mrn,
                label: `${p.mrn} — ${p.name}`,
                sublabel: `Ph: ${p.phoneNumber} · ${p.age}y/${p.sex}`,
                searchText: `${p.mrn} ${p.name} ${p.phoneNumber}`,
              }))}
            />
          </div>
          <div className="field">
            <label>Assign to Doctor<span className="req">*</span></label>
            <SearchableSelect
              required
              disabled={!allowed}
              value={doctorId}
              onChange={setDoctorId}
              placeholder="-- Select Doctor --"
              searchPlaceholder="Search doctor by Name, Degree, or Timings..."
              options={doctors.map((d) => ({
                value: d.id,
                label: `${d.name} (${d.clinicTimings})`,
                sublabel: d.degree || undefined,
                searchText: `${d.name} ${d.degree || ''} ${d.clinicTimings || ''}`,
              }))}
            />
          </div>
        </div>

        <div className="form-grid">
          <div className="field">
            <label>Temp (°F)<span className="req">*</span></label>
            <input type="number" min={90} max={110} step="0.1" required disabled={!allowed} value={tempF} onChange={(e) => setTempF(e.target.value)} placeholder="e.g. 98.6" />
          </div>
          <div className="field">
            <label>SpO2 (%)<span className="req">*</span></label>
            <input type="number" min={50} max={100} required disabled={!allowed} value={spo2} onChange={(e) => setSpo2(e.target.value)} placeholder="e.g. 98" />
          </div>
          <div className="field">
            <label>PR (bpm)<span className="req">*</span></label>
            <input type="number" min={30} max={220} required disabled={!allowed} value={pr} onChange={(e) => setPr(e.target.value)} placeholder="e.g. 76" />
          </div>
          <div className="field">
            <label>BP (mmHg)<span className="req">*</span></label>
            <input required pattern="\d{2,3}\s*/\s*\d{2,3}" title="Format: e.g. 120/80" disabled={!allowed} value={bp} onChange={(e) => setBp(e.target.value)} placeholder="e.g. 120/80" />
          </div>
          <div className="field">
            <label>Weight (kg)<span className="req">*</span></label>
            <input type="number" min={1} max={350} step="0.1" required disabled={!allowed} value={weightKg} onChange={(e) => setWeightKg(e.target.value)} placeholder="e.g. 65" />
          </div>
          <div className="field">
            <label>Height (cm)<span className="req">*</span></label>
            <input type="number" min={20} max={260} required disabled={!allowed} value={heightCm} onChange={(e) => setHeightCm(e.target.value)} placeholder="e.g. 168" />
          </div>
          <div className="field">
            <label>Calculated BMI</label>
            <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-muted)', border: '1px solid var(--border-subtle)', fontSize: 13 }}>
              {visitBmi ? (
                <>
                  <strong>{visitBmi.bmi} kg/m²</strong> ({visitBmi.category})
                </>
              ) : (
                <span style={{ color: 'var(--text-muted)' }}>Enter weight &amp; height</span>
              )}
            </div>
          </div>
        </div>

        <div className="field">
          <label>Complaints</label>
          <textarea
            rows={2}
            disabled={!allowed}
            value={complaints}
            onChange={(e) => setComplaints(e.target.value)}
            placeholder="Chief complaints presented during visit..."
          />
        </div>

        <div>
          <button type="submit" disabled={!allowed} className="btn btn-primary">
            Save Visit Entry → Patient Triage Page <ArrowRight size={14} />
          </button>
        </div>
        <div className="req-note">Fields marked with <span className="req">*</span> are required.</div>
      </form>
    </div>
  );
};

export const PatientTriagePage: React.FC = () => {
  const {
    loggedInUser,
    currentRole,
    visits,
    patients,
    prescriptions,
    staff,
    updateVisitStage,
    setSelectedVisitId,
    setSelectedPatientMrn,
    navigate,
  } = useEopd();

  const canTriage = canEdit(currentRole, 'patient_triage');
  const confirm = useConfirm();
  const [detailModalVisit, setDetailModalVisit] = useState<VisitEntry | null>(null);
  const doctors = staff.filter((s) => s.role === 'DOCTOR');
  const priorityRank: Record<VisitEntry['triagePriority'], number> = {
    Urgent: 0,
    Priority: 1,
    Normal: 2,
  };

  const activeQueue = [...visits]
    .filter((v) => {
      if (v.stage === 'Completed' || prescriptions.some((rx) => rx.visitId === v.id)) return false;
      if (currentRole === 'DOCTOR') {
        const attended = isVisitAttended(v, prescriptions);
        const isMine = canDoctorAttendVisit(loggedInUser, staff, v, visits).allowed;
        if (attended && !isMine) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (currentRole === 'DOCTOR') {
        const aMine = canDoctorAttendVisit(loggedInUser, staff, a, visits).allowed ? 0 : 1;
        const bMine = canDoctorAttendVisit(loggedInUser, staff, b, visits).allowed ? 0 : 1;
        if (aMine !== bMine) return aMine - bMine;
      }
      const pDiff = (priorityRank[a.triagePriority] ?? 9) - (priorityRank[b.triagePriority] ?? 9);
      if (pDiff !== 0) return pDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Patient Triage & Waiting Lists (Step 2)</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Triage based on clinical criteria → Doctor marks Attended → Generate Prescription → Moves to Patients tab.
            </p>
          </div>
          <span className="badge flow-badge-FORMS">
            <Activity size={12} /> TRIAGE: Based on Criteria
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {activeQueue.length === 0 && (
          <div className="card" style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
            No unattended patients in the waiting list. Prescribed patients are listed under Patient Story → Patients.
          </div>
        )}
        {activeQueue.map((v) => {
          const pt = patients.find((p) => p.mrn === v.patientMrn);
          const doc = staff.find((s) => s.id === v.assignedDoctorId);
          const attendance = canDoctorAttendVisit(loggedInUser, staff, v, visits);
          const attended = isVisitAttended(v, prescriptions);
          const canDoctorConsult = isPageAllowedForRole(currentRole, 'E_Prescription_Generation');
          const canEditThisTriage = canTriage && (currentRole !== 'DOCTOR' || attendance.allowed);
          return (
            <div
              key={v.id}
              className="card"
            >
              <div className="triage-visit-row">
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 15 }}>{pt?.name || v.patientMrn}</strong>
                    <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-muted)' }}>{v.patientMrn}</span>
                    <span className="badge">{formatShortClinicalDate(v.createdAt)}</span>
                    {currentRole === 'DOCTOR' && attendance.allowed && (
                      <span className="badge flow-badge-DOCTOR">My Case</span>
                    )}
                    <span
                      className={`badge ${
                        v.triagePriority === 'Urgent'
                          ? 'flow-badge-ALERT'
                          : v.triagePriority === 'Priority'
                            ? 'flow-badge-PENDING'
                            : 'flow-badge-DOCTOR'
                      }`}
                    >
                      {v.triagePriority}
                    </span>
                    <span className="badge flow-badge-NURSE">{v.stage.replace(/_/g, ' ')}</span>
                    {attended && (
                      <span className="badge flow-badge-DOCTOR">
                        Attended{v.attendedAt ? ` · ${formatClinicalDateTime(v.attendedAt)}` : ''}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 13, marginTop: 6 }}>{v.complaints}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                    Criteria: <b>{v.triageCriteria}</b> · Temp {v.tempF}°F · SpO2 {v.spo2}% · PR {v.pr} · BP {v.bp} · Assigned:{' '}
                    <b>{doc?.name || v.assignedDoctorId}</b>
                  </div>
                </div>

                <div className="triage-visit-actions">
                  {canEditThisTriage && currentRole !== 'DOCTOR' && doctors.length > 0 && (
                    <select
                      aria-label="Assign Doctor"
                      value={v.assignedDoctorId}
                      onChange={async (e) => {
                        const nextDocId = e.target.value;
                        const nextDoc = doctors.find((d) => d.id === nextDocId);
                        const ok = await confirm({
                          title: 'Update Assigned Doctor',
                          message: `Assign ${pt?.name || v.patientMrn} (${v.id}) to ${nextDoc?.name || nextDocId}?`,
                          confirmLabel: 'Confirm Assignment',
                          variant: 'primary',
                        });
                        if (!ok) return;
                        updateVisitStage(
                          v.id,
                          v.stage === 'Vitals_Recorded' ? 'Waiting_List' : v.stage,
                          v.triagePriority,
                          v.triageCriteria,
                          nextDocId
                        );
                      }}
                      style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-strong)', fontSize: 12 }}
                    >
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name.startsWith('Dr') ? d.name : `Dr. ${d.name}`}
                        </option>
                      ))}
                    </select>
                  )}
                  {canEditThisTriage && (
                    <>
                      <select
                        value={v.triagePriority}
                        onChange={async (e) => {
                          const nextPriority = e.target.value as VisitEntry['triagePriority'];
                          const ok = await confirm({
                            title: 'Update Triage Priority',
                            message: `Update ${pt?.name || v.patientMrn} triage priority to "${nextPriority}"?`,
                            confirmLabel: 'Confirm Update',
                            variant: 'primary',
                          });
                          if (!ok) return;
                          updateVisitStage(
                            v.id,
                            'Waiting_List',
                            nextPriority,
                            `Triaged as ${nextPriority} by ${currentRole}`
                          );
                        }}
                        style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-strong)', fontSize: 12 }}
                      >
                        <option value="Normal">Normal</option>
                        <option value="Priority">Priority</option>
                        <option value="Urgent">Urgent</option>
                      </select>
                      {currentRole === 'DOCTOR' ? (
                        <select
                          aria-label="Attendance Status"
                          disabled={attended}
                          value={attended ? 'Attended' : 'Unattended'}
                          onChange={async (e) => {
                            if (e.target.value !== 'Attended' || attended) return;
                            const ok = await confirm({
                              title: 'Mark Patient as Attended',
                              message: `Mark ${pt?.name || v.patientMrn} (${v.id}) as Attended by ${doc?.name || v.assignedDoctorId}?`,
                              confirmLabel: 'Confirm Attended',
                              variant: 'primary',
                            });
                            if (!ok) return;
                            updateVisitStage(v.id, 'Doctor_Visit', undefined, undefined, undefined, true);
                          }}
                          style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-strong)', fontSize: 12 }}
                        >
                          <option value="Unattended">Unattended</option>
                          <option value="Attended">Attended</option>
                        </select>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm flow-badge-FORMS"
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Assign to Waiting List',
                              message: `Move ${pt?.name || v.patientMrn} (${v.id}) to the Waiting List for ${doc?.name || v.assignedDoctorId}?`,
                              confirmLabel: 'Confirm',
                              variant: 'primary',
                            });
                            if (!ok) return;
                            updateVisitStage(v.id, 'Waiting_List');
                          }}
                        >
                          Assign to Waiting List
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setDetailModalVisit(v)}
                  >
                    <Eye size={13} /> View Details
                  </button>
                  {canDoctorConsult && (
                    attendance.allowed ? (
                      <button
                        type="button"
                        disabled={!attended}
                        title={!attended ? 'Click Attended first before generating prescription' : 'Generate Prescription'}
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          if (!attended) return;
                          setSelectedPatientMrn(v.patientMrn);
                          setSelectedVisitId(v.id);
                          navigate('E_Prescription_Generation');
                        }}
                      >
                        <Stethoscope size={13} /> Generate Prescription
                      </button>
                    ) : (
                      <span className="badge flow-badge-ALERT" title={attendance.reason}>
                        Assigned to {doc?.name || v.assignedDoctorId}
                      </span>
                    )
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {(() => {
        const modalPt = detailModalVisit ? patients.find((p) => p.mrn === detailModalVisit.patientMrn) : undefined;
        const modalDoc = detailModalVisit ? staff.find((s) => s.id === detailModalVisit.assignedDoctorId) : undefined;
        const modalAttendance = detailModalVisit
          ? canDoctorAttendVisit(loggedInUser, staff, detailModalVisit, visits)
          : { allowed: false, reason: '' };
        const activeConditions = (modalPt?.diseaseHistory || []).filter((d) => d.active);
        return (
          <CenterModal
            open={Boolean(detailModalVisit)}
            maxWidth={720}
            title={modalPt ? `${modalPt.name} (${modalPt.mrn})` : detailModalVisit?.patientMrn || 'Patient Details'}
            badge={
              detailModalVisit ? (
                <span
                  className={`badge ${
                    detailModalVisit.triagePriority === 'Urgent'
                      ? 'flow-badge-ALERT'
                      : detailModalVisit.triagePriority === 'Priority'
                        ? 'flow-badge-PENDING'
                        : 'flow-badge-DOCTOR'
                  }`}
                >
                  {detailModalVisit.triagePriority}
                </span>
              ) : undefined
            }
            onClose={() => setDetailModalVisit(null)}
          >
            {detailModalVisit && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {currentRole === 'DOCTOR' && !modalAttendance.allowed && (
                  <div className="alert-banner alert-info" style={{ margin: 0 }}>
                    <span>
                      Assigned to <strong>{modalDoc?.name || detailModalVisit.assignedDoctorId}</strong>. Read-only view — only the tagged doctor can attend or prescribe for this patient.
                    </span>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
                  <div style={{ padding: 10, borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Age / Sex</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                      {modalPt ? `${modalPt.age}Y / ${modalPt.sex}` : '—'}
                    </div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Phone</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{modalPt?.phoneNumber || '—'}</div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Assigned Doctor</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{modalDoc?.name || detailModalVisit.assignedDoctorId}</div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Visit Registered</div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{formatClinicalDateTime(detailModalVisit.createdAt)}</div>
                  </div>
                </div>

                <div style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border-subtle)', background: '#ffffff' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                    Vitals &amp; Chief Complaint
                  </div>
                  <div style={{ fontSize: 13, marginBottom: 6 }}>
                    <strong>Chief Complaint:</strong> {detailModalVisit.complaints || '—'}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    Temp: <strong>{detailModalVisit.tempF || '—'}°F</strong> · SpO2:{' '}
                    <strong>{detailModalVisit.spo2 || '—'}%</strong> · PR:{' '}
                    <strong>{detailModalVisit.pr || '—'} bpm</strong> · BP:{' '}
                    <strong>{detailModalVisit.bp || '—'}</strong> · Criteria:{' '}
                    <strong>{detailModalVisit.triageCriteria || '—'}</strong>
                  </div>
                </div>

                <div style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border-subtle)', background: '#ffffff' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                    Active Conditions ({activeConditions.length})
                  </div>
                  {activeConditions.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No active chronic conditions recorded.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {activeConditions.map((d, i) => (
                        <div key={`${d.disease}-${i}`} style={{ fontSize: 12.5 }}>
                          <strong>{d.disease}</strong>
                          {d.medications ? ` — ${d.medications}` : ''}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-sm" onClick={() => setDetailModalVisit(null)}>
                    Close
                  </button>
                </div>
              </div>
            )}
          </CenterModal>
        );
      })()}
    </div>
  );
};

export const PrescribedPatientsPage: React.FC = () => {
  const {
    loggedInUser,
    currentRole,
    visits,
    patients,
    prescriptions,
    labReports,
    bills,
    staff,
    globalSearch,
  } = useEopd();

  const [query, setQuery] = useState('');
  const [selectedPrescribedVisitId, setSelectedPrescribedVisitId] = useState<string | null>(null);
  const q = (query || globalSearch).trim().toLowerCase();

  const prescribedVisits = [...visits]
    .filter((v) => prescriptions.some((rx) => rx.visitId === v.id))
    .filter((v) => {
      if (!q) return true;
      const pt = patients.find((p) => p.mrn === v.patientMrn);
      const doc = staff.find((s) => s.id === v.assignedDoctorId);
      const rx = prescriptions.find((r) => r.visitId === v.id);
      return `${pt?.name || ''} ${v.patientMrn} ${v.id} ${rx?.id || ''} ${rx?.diagnosis || ''} ${doc?.name || ''}`
        .toLowerCase()
        .includes(q);
    })
    .sort((a, b) => {
      if (currentRole === 'DOCTOR') {
        const aMine = canDoctorAttendVisit(loggedInUser, staff, a, visits).allowed ? 0 : 1;
        const bMine = canDoctorAttendVisit(loggedInUser, staff, b, visits).allowed ? 0 : 1;
        if (aMine !== bMine) return aMine - bMine;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const modalVisit = selectedPrescribedVisitId
    ? prescribedVisits.find((v) => v.id === selectedPrescribedVisitId) || null
    : null;
  const modalPatient = modalVisit ? patients.find((p) => p.mrn === modalVisit.patientMrn) : undefined;
  const modalDoctor = modalVisit ? staff.find((s) => s.id === modalVisit.assignedDoctorId) : undefined;
  const modalRx = modalVisit ? prescriptions.find((rx) => rx.visitId === modalVisit.id) : undefined;
  const modalLabs = modalVisit
    ? labReports.filter((l) => l.visitId === modalVisit.id || (modalRx && l.prescriptionId === modalRx.id))
    : [];
  const modalBill = modalRx ? bills.find((b) => b.prescriptionId === modalRx.id) : undefined;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Patients ({prescribedVisits.length})</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Patients with generated prescriptions. Click any card to view complete details and timings.
            </p>
          </div>
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 340 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Patient, MRN, Rx ID, Diagnosis..."
              style={{ width: '100%', padding: '7px 10px 7px 30px', borderRadius: 6, border: '1px solid var(--border-strong)', fontSize: 13 }}
            />
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12 }}>
        {prescribedVisits.map((v) => {
          const pt = patients.find((p) => p.mrn === v.patientMrn);
          const doc = staff.find((s) => s.id === v.assignedDoctorId);
          const rx = prescriptions.find((r) => r.visitId === v.id);
          const bill = rx ? bills.find((b) => b.prescriptionId === rx.id) : undefined;
          return (
            <div
              key={`pat-card-${v.id}`}
              className="card"
              onClick={() => setSelectedPrescribedVisitId(v.id)}
              style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <strong style={{ fontSize: 15 }}>{pt?.name || v.patientMrn}</strong>
                  <div style={{ fontSize: 11.5, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                    {v.patientMrn} · {v.id}
                  </div>
                </div>
                <span className={`badge ${bill ? 'flow-badge-DOCTOR' : 'flow-badge-ALERT'}`}>
                  {bill ? 'Bill Paid' : 'Bill Unpaid'}
                </span>
              </div>

              <div style={{ fontSize: 12.5 }}>
                <div>
                  <strong>Diagnosis:</strong> {rx?.diagnosis || '-'}
                </div>
                <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                  <strong>Doctor:</strong> {doc?.name || rx?.referredBy || v.assignedDoctorId}
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: 11.5, marginTop: 2 }}>
                  Rx: {rx?.id || '-'} · {rx ? formatClinicalDateTime(rx.createdAt) : '-'}
                </div>
              </div>

              <div style={{ fontSize: 11.5, color: '#0369a1', fontWeight: 600, marginTop: 'auto' }}>
                Click card to view full details &amp; timings →
              </div>
            </div>
          );
        })}
        {prescribedVisits.length === 0 && (
          <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--text-muted)' }}>
            No prescribed patients yet. Patients appear here after their prescription is generated.
          </div>
        )}
      </div>

      <CenterModal
        open={Boolean(modalVisit)}
        maxWidth={860}
        title={modalVisit ? `Patient Record · ${modalPatient?.name || modalVisit.patientMrn}` : 'Patient Record'}
        badge={
          modalVisit ? (
            <span className={`badge ${modalBill ? 'flow-badge-DOCTOR' : 'flow-badge-ALERT'}`}>
              {modalBill ? 'Bill Paid' : 'Bill Unpaid'}
            </span>
          ) : undefined
        }
        onClose={() => setSelectedPrescribedVisitId(null)}
      >
        {modalVisit && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
              <div style={{ background: 'var(--bg-muted)', padding: '8px 10px', borderRadius: 8, fontSize: 12.5 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Patient &amp; Contact</div>
                <strong>{modalPatient?.name || modalVisit.patientMrn}</strong>
                <div style={{ fontSize: 11.5 }}>
                  {modalPatient ? `${modalPatient.age}y / ${modalPatient.sex} · Ph: ${modalPatient.phoneNumber}` : modalVisit.patientMrn}
                </div>
                {modalPatient?.allergies && (
                  <div style={{ marginTop: 4 }}>
                    <span className="badge flow-badge-ALERT">Allergies: {modalPatient.allergies}</span>
                  </div>
                )}
              </div>

              <div style={{ background: 'var(--bg-muted)', padding: '8px 10px', borderRadius: 8, fontSize: 12.5 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Visit &amp; Vitals Time</div>
                <strong>{formatClinicalDateTime(modalVisit.createdAt)}</strong>
                <div style={{ fontSize: 11.5 }}>
                  {modalVisit.id} · {modalVisit.triagePriority}
                </div>
              </div>

              <div style={{ background: 'var(--bg-muted)', padding: '8px 10px', borderRadius: 8, fontSize: 12.5 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Doctor Attended Time</div>
                <strong>{modalDoctor?.name || modalRx?.referredBy || modalVisit.assignedDoctorId}</strong>
                <div style={{ fontSize: 11.5, color: '#15803d' }}>
                  {modalVisit.attendedAt ? formatClinicalDateTime(modalVisit.attendedAt) : 'Recorded at consultation'}
                </div>
              </div>

              <div style={{ background: 'var(--bg-muted)', padding: '8px 10px', borderRadius: 8, fontSize: 12.5 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Prescription Generated</div>
                <strong>{modalRx?.id || '-'}</strong>
                <div style={{ fontSize: 11.5 }}>
                  {modalRx ? formatClinicalDateTime(modalRx.createdAt) : '-'}
                </div>
              </div>

              <div style={{ background: 'var(--bg-muted)', padding: '8px 10px', borderRadius: 8, fontSize: 12.5 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Bill Paid Time</div>
                {modalBill ? (
                  <>
                    <strong style={{ color: '#15803d' }}>Paid ₹{modalBill.totalAmount.toFixed(2)} ({modalBill.paymentMode})</strong>
                    <div style={{ fontSize: 11.5 }}>{formatClinicalDateTime(modalBill.createdAt)}</div>
                  </>
                ) : (
                  <strong style={{ color: '#b91c1c' }}>Unpaid</strong>
                )}
              </div>
            </div>

            <div style={{ background: 'var(--bg-muted)', padding: '10px 12px', borderRadius: 8, fontSize: 12.5 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
                <div>
                  <strong>Chief Complaints:</strong> {modalRx?.complaints || modalVisit.complaints || '-'}
                </div>
                <div>
                  <strong>Diagnosis:</strong> {modalRx?.diagnosis || '-'}
                </div>
                <div>
                  <strong>Vitals:</strong> Temp {modalVisit.tempF}°F · SpO2 {modalVisit.spo2}% · PR {modalVisit.pr} · BP {modalVisit.bp} · BMI {computeBmi(modalVisit.weightKg, modalVisit.heightCm).bmi}
                </div>
                <div>
                  <strong>Clinical Findings:</strong> {modalRx?.clinicalFindings || '-'}
                </div>
              </div>
            </div>

            {modalRx && (
              <div>
                <strong style={{ fontSize: 13.5, display: 'block', marginBottom: 6 }}>
                  Prescribed Medicines ({modalRx.items.length})
                </strong>
                <div style={{ overflowX: 'auto' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Medicine</th>
                        <th>Form &amp; Dosage (M-A-E-N)</th>
                        <th>Duration &amp; Diet</th>
                        <th>Qty</th>
                        <th>Orders</th>
                      </tr>
                    </thead>
                    <tbody>
                      {modalRx.items.map((it, idx) => (
                        <tr key={`m-rx-${idx}`}>
                          <td><strong>{it.drugName}</strong> {it.strength}</td>
                          <td>{it.formType} · {it.dosage.morning}-{it.dosage.afternoon}-{it.dosage.evening}-{it.dosage.night}</td>
                          <td>{it.durationDays}d ({it.dietPreference})</td>
                          <td>{it.totalUnits}</td>
                          <td>{it.specialOrders || '-'}</td>
                        </tr>
                      ))}
                      {modalRx.items.length === 0 && (
                        <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No medicines</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {modalLabs.length > 0 && (
              <div>
                <strong style={{ fontSize: 13.5, display: 'block', marginBottom: 6 }}>
                  Lab Tests &amp; Timings ({modalLabs.length})
                </strong>
                <div style={{ overflowX: 'auto' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Test Name</th>
                        <th>Status</th>
                        <th>Sample Collected Time</th>
                        <th>Report Completed Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {modalLabs.map((lab) => (
                        <tr key={lab.id}>
                          <td><strong>{lab.testName}</strong> ({lab.testMode})</td>
                          <td><span className="badge">{formatLabStatusLabel(lab.status)}</span></td>
                          <td>{lab.sampleCollectedTime ? formatClinicalDateTime(lab.sampleCollectedTime) : 'Pending'}</td>
                          <td>{lab.reportedTime ? formatClinicalDateTime(lab.reportedTime) : 'Pending'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-sm" onClick={() => setSelectedPrescribedVisitId(null)}>
                Close
              </button>
            </div>
          </div>
        )}
      </CenterModal>
    </div>
  );
};
