import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, ArrowRight, HeartPulse, Plus, Search, Stethoscope, UserPlus } from '../components/Icons';
import { CenterModal } from '../components/CenterModal';
import { useConfirm } from '../components/ConfirmDialog';
import { PatientClinicalDossier } from '../components/PatientClinicalDossier';
import { useEopd } from '../context/EopdContext';
import { canCreate, canEdit, isPageAllowedForRole } from '../data/rbac';
import { DEFAULT_DISEASE_HISTORY_TEMPLATE } from '../data/seed';
import {
  canActorEditRecord,
  canDoctorAttendVisit,
  computeBmi,
  formatShortClinicalDate,
  getLoggedInDoctor,
} from '../utils/clinical';
import { DiseaseHistoryEntry, Patient, VisitEntry } from '../types/eopd';

export const NewPatientSignupPage: React.FC = () => {
  const { currentRole, registerPatient, navigate } = useEopd();
  const allowed = canCreate(currentRole, 'patient_profile');

  const [name, setName] = useState('');
  const [dob, setDob] = useState('1995-01-01');
  const [age, setAge] = useState(30);
  const [sex, setSex] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [address, setAddress] = useState('');
  const [govIdOptional, setGovIdOptional] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [heightCm, setHeightCm] = useState(165);
  const [weightKg, setWeightKg] = useState(65);
  const [differentlyAbled, setDifferentlyAbled] = useState(false);
  const [allergies, setAllergies] = useState('');
  const [history, setHistory] = useState<DiseaseHistoryEntry[]>(() =>
    DEFAULT_DISEASE_HISTORY_TEMPLATE.map((d) => ({ ...d }))
  );
  const [createdMrn, setCreatedMrn] = useState('');
  const bmiInfo = computeBmi(weightKg, heightCm);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowed) return;
    const pt = registerPatient({
      name,
      dob,
      age,
      sex,
      address,
      govIdOptional,
      phoneNumber,
      heightCm,
      weightKg,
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
                    if (y > 1900) setAge(Math.max(0, new Date().getFullYear() - y));
                  }
                }}
              />
            </div>
            <div className="field">
              <label>Age<span className="req">*</span></label>
              <input type="number" min={0} max={130} required disabled={!allowed} value={age} onChange={(e) => setAge(Number(e.target.value))} />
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
              <input type="number" min={20} max={260} required disabled={!allowed} value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>Weight (kg)<span className="req">*</span></label>
              <input type="number" min={1} max={350} required disabled={!allowed} value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} />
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
                <strong>{bmiInfo.bmi} kg/m²</strong> ({bmiInfo.category})
              </div>
            </div>
          </div>

          <div>
            <strong style={{ fontSize: 13.5, display: 'block', marginBottom: 8 }}>
              Disease History and Medications History
            </strong>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: 60 }}>Has?</th>
                    <th>Disease</th>
                    <th>Medications</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((row, idx) => (
                    <tr key={row.disease}>
                      <td>
                        <input
                          type="checkbox"
                          disabled={!allowed}
                          checked={row.active}
                          onChange={(e) =>
                            setHistory((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, active: e.target.checked } : item))
                            )
                          }
                        />
                      </td>
                      <td style={{ fontWeight: 600 }}>{row.disease}</td>
                      <td>
                        <input
                          disabled={!allowed}
                          style={{ width: '100%', padding: '5px 8px', border: '1px solid var(--border-strong)', borderRadius: 6 }}
                          value={row.medications}
                          onChange={(e) =>
                            setHistory((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, medications: e.target.value } : item))
                            )
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="submit" disabled={!allowed} className="btn btn-primary">
              <UserPlus size={15} /> Save & Generate MRN Number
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
    loggedInUser,
    currentRole,
    patients,
    staff,
    selectedPatientMrn,
    setSelectedPatientMrn,
    createOrUpdateVisit,
    navigate,
  } = useEopd();

  const allowed = canCreate(currentRole, 'patient_vitals');
  const pt = patients.find((p) => p.mrn === selectedPatientMrn) || patients[0];
  const doctors = staff.filter((s) => s.role === 'DOCTOR');
  const loggedInDoctor = getLoggedInDoctor(loggedInUser, staff);

  const [tempF, setTempF] = useState(98.6);
  const [spo2, setSpo2] = useState(98);
  const [pr, setPr] = useState(76);
  const [bp, setBp] = useState('120/80');
  const [weightKg, setWeightKg] = useState(pt?.weightKg ?? 65);
  const [heightCm, setHeightCm] = useState(pt?.heightCm ?? 168);
  const [complaints, setComplaints] = useState('');
  const [doctorId, setDoctorId] = useState(loggedInDoctor?.id || doctors[0]?.id || 'DOC-01');
  const visitBmi = computeBmi(weightKg, heightCm);

  useEffect(() => {
    if (doctors.length > 0 && !doctors.some((d) => d.id === doctorId)) {
      setDoctorId(loggedInDoctor?.id || doctors[0].id);
    }
  }, [doctors, doctorId, loggedInDoctor]);

  const isAbnormal = tempF >= 100.4 || spo2 < 94 || pr > 110 || Number(bp.split('/')[0] || 0) >= 145;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowed || !pt) return;
    createOrUpdateVisit({
      patientMrn: pt.mrn,
      tempF,
      spo2,
      pr,
      bp,
      weightKg,
      heightCm,
      complaints: complaints || 'General OPD consultation',
      triagePriority: isAbnormal ? 'Urgent' : 'Normal',
      triageCriteria: isAbnormal ? 'Abnormal Vitals Detected' : 'Standard OPD',
      stage: 'Vitals_Recorded',
      assignedDoctorId: doctorId,
    });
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
            <select value={pt?.mrn || ''} onChange={(e) => setSelectedPatientMrn(e.target.value)}>
              {patients.map((p) => (
                <option key={p.mrn} value={p.mrn}>
                  {p.mrn} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Assign to Doctor<span className="req">*</span></label>
            <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.clinicTimings})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-grid">
          <div className="field">
            <label>Temp (°F)<span className="req">*</span></label>
            <input type="number" min={90} max={110} step="0.1" required disabled={!allowed} value={tempF} onChange={(e) => setTempF(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>SpO2 (%)<span className="req">*</span></label>
            <input type="number" min={50} max={100} required disabled={!allowed} value={spo2} onChange={(e) => setSpo2(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>PR (bpm)<span className="req">*</span></label>
            <input type="number" min={30} max={220} required disabled={!allowed} value={pr} onChange={(e) => setPr(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>BP (mmHg)<span className="req">*</span></label>
            <input required pattern="\d{2,3}\s*/\s*\d{2,3}" title="Format: e.g. 120/80" disabled={!allowed} value={bp} onChange={(e) => setBp(e.target.value)} placeholder="120/80" />
          </div>
          <div className="field">
            <label>Weight (kg)<span className="req">*</span></label>
            <input type="number" min={1} max={350} step="0.1" required disabled={!allowed} value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Height (cm)<span className="req">*</span></label>
            <input type="number" min={20} max={260} required disabled={!allowed} value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Calculated BMI</label>
            <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-muted)', border: '1px solid var(--border-subtle)', fontSize: 13 }}>
              <strong>{visitBmi.bmi} kg/m²</strong> ({visitBmi.category})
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
    staff,
    updateVisitStage,
    setSelectedVisitId,
    setSelectedPatientMrn,
    navigate,
  } = useEopd();

  const canTriage = canEdit(currentRole, 'patient_triage');
  const confirm = useConfirm();
  const doctors = staff.filter((s) => s.role === 'DOCTOR');
  const activeQueue = [...visits]
    .filter((v) => v.stage !== 'Completed')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Patient Triage & Waiting Lists (Step 2)</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Triage based on clinical criteria → Assign Doctor for today&apos;s visit → Only assigned Doctor can attend.
            </p>
          </div>
          <span className="badge flow-badge-FORMS">
            <Activity size={12} /> TRIAGE: Based on Criteria
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {activeQueue.map((v) => {
          const pt = patients.find((p) => p.mrn === v.patientMrn);
          const doc = staff.find((s) => s.id === v.assignedDoctorId);
          const attendance = canDoctorAttendVisit(loggedInUser, staff, v, visits);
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
                      <button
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
                    </>
                  )}
                  {canDoctorConsult && (
                    attendance.allowed ? (
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          setSelectedPatientMrn(v.patientMrn);
                          setSelectedVisitId(v.id);
                          updateVisitStage(v.id, 'Doctor_Visit');
                          navigate('E_Prescription_Generation');
                        }}
                      >
                        <Stethoscope size={13} /> SEES DOCTOR → E-Rx
                      </button>
                    ) : (
                      <span className="badge flow-badge-ALERT" title={attendance.reason}>
                        Assigned to {doc?.name || v.assignedDoctorId} · Locked
                      </span>
                    )
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
