import React, { useState } from 'react';
import { eopdDb } from '../api/eopdDbClient';
import { AlertTriangle, CheckCircle2, Edit3, Eye, Plus, Trash2 } from '../components/Icons';
import { PasswordInput } from '../components/PasswordInput';

const MAX_CERT_BYTES = 4.5 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

async function compressImageToLimit(file: File): Promise<string> {
  const rawUrl = await readFileAsDataUrl(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file'));
    el.src = rawUrl;
  });

  const maxDim = 1600;
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl;
  ctx.drawImage(img, 0, 0, width, height);

  for (const quality of [0.85, 0.72, 0.58, 0.45]) {
    const compressed = canvas.toDataURL('image/jpeg', quality);
    const approxBytes = Math.ceil((compressed.length * 3) / 4);
    if (approxBytes <= MAX_CERT_BYTES) return compressed;
  }
  return canvas.toDataURL('image/jpeg', 0.4);
}

async function readAndUploadCertificate(file: File): Promise<{ fileName: string; url: string }> {
  let dataUrl: string;
  if (file.type.startsWith('image/')) {
    dataUrl = file.size > 1.5 * 1024 * 1024 ? await compressImageToLimit(file) : await readFileAsDataUrl(file);
  } else {
    if (file.size > 5 * 1024 * 1024) {
      throw new Error(`PDF is ${(file.size / (1024 * 1024)).toFixed(1)} MB (max 5 MB). Please compress the PDF or upload an image.`);
    }
    dataUrl = await readFileAsDataUrl(file);
  }
  const res = await eopdDb.uploadCertificate(file.name, dataUrl);
  return { fileName: res.fileName, url: res.url };
}
import { useEopd } from '../context/EopdContext';
import { ROLE_META, canDelete, canEdit, isPageAllowedForRole } from '../data/rbac';
import { SlideDrawer } from '../components/SlideDrawer';
import { CenterModal } from '../components/CenterModal';
import { useConfirm } from '../components/ConfirmDialog';
import { canDoctorAttendVisit } from '../utils/clinical';
import { PageId, Role, StaffMember, VisitEntry } from '../types/eopd';

const STAGE_BADGE_MAP: Record<VisitEntry['stage'], { label: string; className: string }> = {
  Registered: { label: 'Registered', className: 'flow-badge-NURSE' },
  Vitals_Recorded: { label: 'Vitals Recorded', className: 'flow-badge-NURSE' },
  Triaged: { label: 'Triaged', className: 'flow-badge-FORMS' },
  Waiting_List: { label: 'Waiting List', className: 'flow-badge-NURSE' },
  Doctor_Visit: { label: 'Doctor Visit', className: 'flow-badge-DOCTOR' },
  Surgical_Intervention: { label: 'Surgical Intervention', className: 'flow-badge-ALERT' },
  Lab_Requested: { label: 'Lab Requested', className: 'flow-badge-LAB_TECH' },
  Pharmacy_Billing: { label: 'Pharmacy Billing', className: 'flow-badge-PHARMACIST' },
  Completed: { label: 'Completed', className: 'flow-badge-DOCTOR' },
};

export const AdminDashboardPage: React.FC = () => {
  const {
    loggedInUser,
    currentRole,
    patients,
    visits,
    staff,
    inventory,
    prescriptions,
    labReports,
    alerts,
    globalSearch,
    navigate,
    setSelectedPatientMrn,
    setSelectedVisitId,
    setSelectedPrescriptionId,
  } = useEopd();

  const [filter, setFilter] = useState<'ALL' | 'URGENT' | 'WAITING' | 'LAB' | 'PHARMACY' | 'COMPLETED'>('ALL');
  const [drawerVisit, setDrawerVisit] = useState<VisitEntry | null>(null);

  const lowStockCount = inventory.filter((i) => i.stockQuantity <= i.reorderLevel).length;

  const filteredVisits = visits.filter((v) => {
    const pt = patients.find((p) => p.mrn === v.patientMrn);
    const q = globalSearch.trim().toLowerCase();
    if (q) {
      const hay = `${v.id} ${v.patientMrn} ${pt?.name || ''} ${v.complaints}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filter === 'URGENT') return v.triagePriority === 'Urgent';
    if (filter === 'WAITING') return ['Registered', 'Vitals_Recorded', 'Triaged', 'Waiting_List'].includes(v.stage);
    if (filter === 'LAB') return v.stage === 'Lab_Requested';
    if (filter === 'PHARMACY') return v.stage === 'Pharmacy_Billing';
    if (filter === 'COMPLETED') return v.stage === 'Completed';
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Step-by-Step Patient Story Flow Bar (Page 3)
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 10 }}>
          Patient Story Flow (Click any step)
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className="btn btn-sm flow-badge-NURSE" onClick={() => navigate('New_Patient_Signup_page')}>
            1. New Patient (MRN)
          </button>
          <span>→</span>
          <button className="btn btn-sm flow-badge-NURSE" onClick={() => navigate('Existing_Patient_Details_page')}>
            2. Patient Details
          </button>
          <span>→</span>
          <button className="btn btn-sm flow-badge-NURSE" onClick={() => navigate('Patient_Vitals_page')}>
            3. Vitals
          </button>
          <span>→</span>
          <button className="btn btn-sm flow-badge-FORMS" onClick={() => navigate('Patient_Triage_page')}>
            4. Triage
          </button>
          <span>→</span>
          <button className="btn btn-sm flow-badge-DOCTOR" onClick={() => navigate('E_Prescription_Generation')}>
            5. Doctor & E-Rx
          </button>
          <span>→</span>
          <button className="btn btn-sm flow-badge-LAB_TECH" onClick={() => navigate('Lab_Report_Entry_Page')}>
            6. Lab Report
          </button>
          <span>→</span>
          <button className="btn btn-sm flow-badge-PHARMACIST" onClick={() => navigate('Billing_Page')}>
            7. Pharmacy & Billing
          </button>
        </div>
      </div> */}

      {/* KPI Row */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Patients & Visits</span>
          <strong style={{ fontSize: 24 }}>{patients.length} / {visits.length}</strong>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Registered Patients / Clinic Visits</span>
        </div>
        <div className="kpi-card">
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>E-Prescriptions</span>
          <strong style={{ fontSize: 24 }}>{prescriptions.length}</strong>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{labReports.length} Lab Reports</span>
        </div>
        <div className="kpi-card">
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Team & Inventory</span>
          <strong style={{ fontSize: 24 }}>{staff.length} / {inventory.length}</strong>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Active Staff &amp; Stock Items</span>
        </div>
        <div className="kpi-card">
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Warnings & Alerts</span>
          <strong style={{ fontSize: 24 }}>{alerts.filter((a) => !a.acknowledged).length}</strong>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{lowStockCount} Low Stock Alerts</span>
        </div>
      </div>

      {/* Filter Pills */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div className="filter-pills" style={{ marginBottom: 0 }}>
          {[
            { id: 'ALL', label: 'All Visits' },
            { id: 'URGENT', label: 'Urgent Triage' },
            { id: 'WAITING', label: 'Nurse / Waiting' },
            { id: 'LAB', label: 'Lab' },
            { id: 'PHARMACY', label: 'Pharmacy' },
            { id: 'COMPLETED', label: 'Completed' },
          ].map((p) => (
            <button
              key={p.id}
              className={`pill-btn ${filter === p.id ? 'active' : ''}`}
              onClick={() => setFilter(p.id as typeof filter)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Split Grid: Clinic Visits + Flowchart Lists */}
      <div className="split-grid">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <strong style={{ fontSize: 15 }}>Clinic Visits</strong>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Click a visit to route to next step</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filteredVisits.map((v) => {
              const pt = patients.find((p) => p.mrn === v.patientMrn);
              const doc = staff.find((s) => s.id === v.assignedDoctorId);
              const badge = STAGE_BADGE_MAP[v.stage];
              return (
                <div
                  key={v.id}
                  onClick={() => setDrawerVisit(v)}
                  style={{
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 10,
                    padding: '12px 14px',
                    cursor: 'pointer',
                    background: '#ffffff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 14 }}>{pt?.name || v.patientMrn}</strong>
                      <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-muted)' }}>{v.patientMrn}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      {v.triagePriority === 'Urgent' && (
                        <span className="badge flow-badge-ALERT">
                          <AlertTriangle size={11} /> Urgent
                        </span>
                      )}
                      <span className={`badge ${badge.className}`}>{badge.label}</span>
                    </div>
                  </div>

                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{v.complaints}</div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--text-muted)', flexWrap: 'wrap', gap: 6 }}>
                    <span>
                      Temp: <b>{v.tempF}°F</b> · SpO2: <b>{v.spo2}%</b> · PR: <b>{v.pr}</b> · BP: <b>{v.bp}</b>
                    </span>
                    <span>Doctor: {doc?.name || 'Unassigned'}</span>
                  </div>
                </div>
              );
            })}
            {filteredVisits.length === 0 && (
              <div style={{ padding: '20px 10px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                <p style={{ margin: 0 }}>No clinic visits recorded yet.</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Lists (Page 2) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <strong style={{ fontSize: 14, display: 'block', marginBottom: 8 }}>Quick Links</strong>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
              <button className="btn btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('Doctor_Profile_Page')}>
                <span>Lists of Users</span>
                <span className="badge flow-badge-FORMS">{staff.length}</span>
              </button>
              <button className="btn btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('Inventory_Page')}>
                <span>Inventory</span>
                <span className="badge flow-badge-FORMS">{inventory.length}</span>
              </button>
              <button className="btn btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('Existing_Patient_Details_page')}>
                <span>Patient Details & History Lists</span>
                <span className="badge flow-badge-NURSE">{patients.length}</span>
              </button>
              <button className="btn btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('E_Prescription_View')}>
                <span>E-Prescriptions Lists</span>
                <span className="badge flow-badge-DOCTOR">{prescriptions.length}</span>
              </button>
              <button className="btn btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('Lab_Report_Entry_Page')}>
                <span>Lab Reports & Lab Tests Lists</span>
                <span className="badge flow-badge-LAB_TECH">{labReports.length}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MemoTrack Slide-over Drawer for Quick Visit Routing */}
      <SlideDrawer
        open={!!drawerVisit}
        title={drawerVisit ? `Visit ${drawerVisit.id} · ${drawerVisit.patientMrn}` : ''}
        badge={
          drawerVisit ? (
            <span className={`badge ${STAGE_BADGE_MAP[drawerVisit.stage].className}`}>
              {STAGE_BADGE_MAP[drawerVisit.stage].label}
            </span>
          ) : undefined
        }
        onClose={() => setDrawerVisit(null)}
      >
        {drawerVisit && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="card" style={{ background: 'var(--bg-muted)' }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>
                {patients.find((p) => p.mrn === drawerVisit.patientMrn)?.name}
              </div>
              <div style={{ fontSize: 13 }}>
                Complaints: {drawerVisit.complaints}
                <br />
                Triage: <b>{drawerVisit.triagePriority}</b> ({drawerVisit.triageCriteria})
                <br />
                Vitals: Temp {drawerVisit.tempF}°F · SpO2 {drawerVisit.spo2}% · PR {drawerVisit.pr} · BP {drawerVisit.bp}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {isPageAllowedForRole(currentRole, 'Patient_Vitals_page') && (
                <button
                  className="btn flow-badge-NURSE"
                  onClick={() => {
                    setSelectedPatientMrn(drawerVisit.patientMrn);
                    setSelectedVisitId(drawerVisit.id);
                    setDrawerVisit(null);
                    navigate('Patient_Vitals_page');
                  }}
                >
                  Open Vitals & Complaints (Nurse/Doctor)
                </button>
              )}
              {isPageAllowedForRole(currentRole, 'Patient_Triage_page') && (
                <button
                  className="btn flow-badge-FORMS"
                  onClick={() => {
                    setSelectedVisitId(drawerVisit.id);
                    setDrawerVisit(null);
                    navigate('Patient_Triage_page');
                  }}
                >
                  Open Triage & Waiting List
                </button>
              )}
              {isPageAllowedForRole(currentRole, 'E_Prescription_Generation') && (
                canDoctorAttendVisit(loggedInUser, staff, drawerVisit, visits).allowed ? (
                  <button
                    className="btn flow-badge-DOCTOR"
                    onClick={() => {
                      setSelectedPatientMrn(drawerVisit.patientMrn);
                      setSelectedVisitId(drawerVisit.id);
                      setDrawerVisit(null);
                      navigate('E_Prescription_Generation');
                    }}
                  >
                    Doctor Visit → Generate E-Prescription
                  </button>
                ) : (
                  <div className="badge flow-badge-ALERT" style={{ padding: '8px 10px', whiteSpace: 'normal' }}>
                    {canDoctorAttendVisit(loggedInUser, staff, drawerVisit, visits).reason}
                  </div>
                )
              )}
              {isPageAllowedForRole(currentRole, 'Lab_Report_Entry_Page') && (
                <button
                  className="btn flow-badge-LAB_TECH"
                  onClick={() => {
                    setDrawerVisit(null);
                    navigate('Lab_Report_Entry_Page');
                  }}
                >
                  Lab Requests & Report Generation
                </button>
              )}
              {isPageAllowedForRole(currentRole, 'Billing_Page') && (
                <button
                  className="btn flow-badge-PHARMACIST"
                  onClick={() => {
                    const rx = prescriptions.find((p) => p.visitId === drawerVisit.id);
                    if (rx) setSelectedPrescriptionId(rx.id);
                    setDrawerVisit(null);
                    navigate('Billing_Page');
                  }}
                >
                  Pharmacy & Billing
                </button>
              )}
            </div>
          </div>
        )}
      </SlideDrawer>
    </div>
  );
};

interface StaffRolePageProps {
  targetRole: Exclude<Role, 'PATIENT'>;
  profilePage: PageId;
}

export const StaffSignupPage: React.FC<StaffRolePageProps> = ({ targetRole, profilePage }) => {
  const { loggedInUser, provisionStaff, navigate } = useEopd();
  const isDoctor = targetRole === 'DOCTOR';
  const isAdmin = targetRole === 'ADMIN';
  const meta = ROLE_META[targetRole];

  const [name, setName] = useState('');
  const [age, setAge] = useState(30);
  const [sex, setSex] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [degree, setDegree] = useState('');
  const [degreeCert, setDegreeCert] = useState('');
  const [degreeCertUrl, setDegreeCertUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regNo, setRegNo] = useState('');
  const [timings, setTimings] = useState('09:00 AM - 05:00 PM');
  const [eRxService, setERxService] = useState(true);
  const [expYears, setExpYears] = useState('3 Years');
  const [expCert, setExpCert] = useState('');
  const [expCertUrl, setExpCertUrl] = useState('');
  const [uploadingCert, setUploadingCert] = useState(false);

  const [formErr, setFormErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    if (!name.trim() || !degree.trim()) {
      setFormErr('Name and Education / Degree are required.');
      return;
    }
    const phoneKey = phone.replace(/[^0-9]/g, '');
    if (phoneKey.length < 7) {
      setFormErr('Please enter a valid phone number.');
      return;
    }
    if (!Number.isFinite(age) || age < 18 || age > 100) {
      setFormErr('Age must be between 18 and 100.');
      return;
    }
    if (!sex) {
      setFormErr('Sex is required.');
      return;
    }
    if (loginPassword.length < 4) {
      setFormErr('Login password (min 4 chars) is required.');
      return;
    }
    const member: StaffMember = {
      id: `${targetRole.slice(0, 3)}-${Date.now().toString().slice(-4)}`,
      role: targetRole,
      name: name.trim(),
      age,
      sex,
      degree: degree.trim(),
      degreeCertificateName: degreeCert || 'Not uploaded',
      degreeCertificateUrl: degreeCertUrl || undefined,
      phoneNumber: phone.trim(),
      ...(email.trim() ? { email: email.trim() } : {}),
      loginUsername: phoneKey,
      ...(isDoctor
        ? {
          registrationNumber: regNo,
          clinicTimings: timings,
          ePrescriptionService: eRxService,
        }
        : {
          ...(!isAdmin ? { experienceYears: expYears } : {}),
          experienceCertificateName: expCert || 'Not uploaded',
          experienceCertificateUrl: expCertUrl || undefined,
        }),
      verified: true,
      credentialsCreated: true,
      credentialsShared: true,
      consentSigned: true,
      consentSignedAt: new Date().toISOString(),
    };
    setSubmitting(true);
    try {
      await provisionStaff(member, phoneKey, loginPassword);
      navigate(profilePage);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to register staff.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card" style={{ maxWidth: 760 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>{meta.label} Registration</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Create staff profile and issue login credentials.
          </p>
        </div>
        <span className={`badge ${meta.badgeClass}`}>{meta.shortLabel}</span>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-grid">
          <div className="field">
            <label>{isAdmin ? 'Full Name' : 'Name'}<span className="req">*</span></label>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={isAdmin ? 'Clinic Administrator' : `Enter ${meta.label} name`} />
          </div>
          <div className="field">
            <label>Age<span className="req">*</span></label>
            <input type="number" min={18} max={100} required value={age} onChange={(e) => setAge(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Sex<span className="req">*</span></label>
            <select required value={sex} onChange={(e) => setSex(e.target.value as 'Male' | 'Female' | 'Other')}>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="field">
            <label>Phone Number<span className="req">*</span></label>
            <input type="tel" minLength={7} required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile number" />
          </div>
          {isAdmin && (
            <div className="field">
              <label>Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@clinic.com" />
            </div>
          )}
          <div className="field">
            <label>Education / Degree<span className="req">*</span></label>
            <input required value={degree} onChange={(e) => setDegree(e.target.value)} placeholder={isDoctor ? 'M.B.B.S., M.D.' : isAdmin ? 'MBA / B.Sc / Clinic Administrator' : 'B.Sc / DMLT / B.Pharm'} />
          </div>
          <div className="field">
            <label>Upload Degree Certificate (PDF / Image)</label>
            <input
              type="file"
              accept=".pdf,image/*"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setFormErr('');
                setUploadingCert(true);
                try {
                  const uploaded = await readAndUploadCertificate(file);
                  setDegreeCert(uploaded.fileName);
                  setDegreeCertUrl(uploaded.url);
                } catch (err) {
                  setFormErr(err instanceof Error ? err.message : 'Certificate upload failed.');
                } finally {
                  setUploadingCert(false);
                }
              }}
            />
            {degreeCertUrl && (
              <span style={{ fontSize: 11.5, color: '#059669' }}>Uploaded: {degreeCert}</span>
            )}
          </div>

          {isDoctor ? (
            <>
              <div className="field">
                <label>Registration Number<span className="req">*</span></label>
                <input required value={regNo} onChange={(e) => setRegNo(e.target.value)} placeholder="Medical Council Reg. No." />
              </div>
              <div className="field">
                <label>Clinic Timings<span className="req">*</span></label>
                <input required value={timings} onChange={(e) => setTimings(e.target.value)} />
              </div>
              <div className="field">
                <label>E-Prescription Service (Individual Service)</label>
                <select value={eRxService ? 'yes' : 'no'} onChange={(e) => setERxService(e.target.value === 'yes')}>
                  <option value="yes">Enabled</option>
                  <option value="no">Disabled</option>
                </select>
              </div>
            </>
          ) : (
            <>
              {!isAdmin && (
                <div className="field">
                  <label>Experience<span className="req">*</span></label>
                  <input required value={expYears} onChange={(e) => setExpYears(e.target.value)} placeholder="e.g. 4 Years" />
                </div>
              )}
              <div className="field">
                <label>Upload Experience Certificate (PDF / Image)</label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setFormErr('');
                    setUploadingCert(true);
                    try {
                      const uploaded = await readAndUploadCertificate(file);
                      setExpCert(uploaded.fileName);
                      setExpCertUrl(uploaded.url);
                    } catch (err) {
                      setFormErr(err instanceof Error ? err.message : 'Certificate upload failed.');
                    } finally {
                      setUploadingCert(false);
                    }
                  }}
                />
                {expCertUrl && (
                  <span style={{ fontSize: 11.5, color: '#059669' }}>Uploaded: {expCert}</span>
                )}
              </div>
            </>
          )}
          <div className="field">
            <label>Login Password<span className="req">*</span></label>
            <PasswordInput
              required
              minLength={4}
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Min 4 characters"
            />
          </div>
        </div>

        {formErr && (
          <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
            {formErr}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="submit" disabled={submitting || uploadingCert} className="btn btn-primary">
            {uploadingCert ? 'Uploading file...' : submitting ? 'Saving...' : `Create ${meta.shortLabel} & Issue Login`}
          </button>
          {loggedInUser && (
            <button type="button" className="btn" onClick={() => navigate(profilePage)}>
              View {meta.shortLabel} Profiles
            </button>
          )}
        </div>
        <div className="req-note">Fields marked with <span className="req">*</span> are required.</div>
      </form>
    </div>
  );
};

export const StaffProfilePage: React.FC<{
  targetRole: Exclude<Role, 'PATIENT'>;
  signupPage: PageId;
}> = ({ targetRole, signupPage }) => {
  const { currentRole, loggedInUser, staff, upsertStaff, deleteStaffMember, navigate } = useEopd();
  const meta = ROLE_META[targetRole];
  const members = staff.filter((s) => s.role === targetRole);
  const canModify =
    currentRole === 'ADMIN' ||
    (currentRole === 'DOCTOR' && targetRole === 'DOCTOR' && canEdit(currentRole, 'staff_profiles'));
  const canDel = canDelete(currentRole, 'staff_profiles');
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [editUploadErr, setEditUploadErr] = useState('');
  const confirm = useConfirm();
  const [previewDoc, setPreviewDoc] = useState<{ title: string; fileName: string; url: string } | null>(null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>{meta.label} Profiles</h2>
          </div>
          {isPageAllowedForRole(currentRole, signupPage) && (
            <button className="btn btn-sm btn-primary" onClick={() => navigate(signupPage)}>
              <Plus size={14} /> Add {meta.shortLabel}
            </button>
          )}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name & Contact</th>
                <th>Age / Sex</th>
                <th>Degree & Certificate</th>
                <th>{targetRole === 'DOCTOR' ? 'Reg No. / Timings / E-Rx' : targetRole === 'ADMIN' ? 'Login Phone' : 'Experience & Certificate'}</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{m.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{m.phoneNumber}</div>
                  </td>
                  <td>
                    {m.age} / {m.sex}
                  </td>
                  <td>
                    <div>{m.degree}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                      <span>{m.degreeCertificateName}</span>
                      {m.degreeCertificateUrl && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ padding: '2px 7px', fontSize: 11 }}
                          onClick={() =>
                            setPreviewDoc({
                              title: `${m.name} — Degree Certificate`,
                              fileName: m.degreeCertificateName,
                              url: m.degreeCertificateUrl!,
                            })
                          }
                        >
                          <Eye size={11} /> View
                        </button>
                      )}
                    </div>
                  </td>
                  <td>
                    {targetRole === 'DOCTOR' ? (
                      <div style={{ fontSize: 12.5 }}>
                        <div>Reg: {m.registrationNumber}</div>
                        <div>{m.clinicTimings}</div>
                        <div>E-Rx Service: {m.ePrescriptionService ? 'Yes' : 'No'}</div>
                      </div>
                    ) : targetRole === 'ADMIN' ? (
                      <div style={{ fontSize: 12.5, fontFamily: 'monospace' }}>
                        {m.phoneNumber || m.loginUsername || '-'}
                      </div>
                    ) : (
                      <div style={{ fontSize: 12.5 }}>
                        <div>{m.experienceYears}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                          <span>{m.experienceCertificateName}</span>
                          {m.experienceCertificateUrl && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ padding: '2px 7px', fontSize: 11 }}
                              onClick={() =>
                                setPreviewDoc({
                                  title: `${m.name} — Experience Certificate`,
                                  fileName: m.experienceCertificateName || 'experience_certificate',
                                  url: m.experienceCertificateUrl!,
                                })
                              }
                            >
                              <Eye size={11} /> View
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${m.verified && m.consentSigned ? 'flow-badge-DOCTOR' : 'flow-badge-PENDING'}`}>
                      {m.verified && m.consentSigned ? 'Active' : 'Pending'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {canModify && (
                        <button className="btn btn-sm" onClick={() => { setEditUploadErr(''); setEditing(m); }}>
                          <Edit3 size={12} /> Edit
                        </button>
                      )}
                      {canDel &&
                        (!m.loginUsername ||
                          m.loginUsername.toLowerCase() !== loggedInUser?.username?.toLowerCase()) &&
                        m.phoneNumber.replace(/[^0-9]/g, '') !== loggedInUser?.username?.toLowerCase() && (
                          <button
                            className="btn btn-sm btn-danger"
                            title="Delete user"
                            onClick={async () => {
                              const ok = await confirm({
                                title: 'Delete Staff Member',
                                message: `Delete ${m.name} (${m.role}) and revoke their login? This action cannot be undone.`,
                                confirmLabel: 'Delete User',
                                variant: 'danger',
                              });
                              if (ok) {
                                deleteStaffMember(m.id);
                              }
                            }}
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        )}
                      {!canModify && !canDel && (
                        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <CenterModal
        open={Boolean(editing)}
        title={editing ? `Edit ${editing.name}` : 'Edit Staff'}
        badge={<span className="badge">{meta.label}</span>}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <>
            <div className="form-grid">
              <div className="field">
                <label>Name<span className="req">*</span></label>
                <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </div>
              <div className="field">
                <label>Age<span className="req">*</span></label>
                <input
                  type="number"
                  min={18}
                  max={100}
                  required
                  value={editing.age}
                  onChange={(e) => setEditing({ ...editing, age: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label>Sex<span className="req">*</span></label>
                <select
                  required
                  value={editing.sex}
                  onChange={(e) => setEditing({ ...editing, sex: e.target.value as 'Male' | 'Female' | 'Other' })}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="field">
                <label>Phone Number<span className="req">*</span></label>
                <input required value={editing.phoneNumber} onChange={(e) => setEditing({ ...editing, phoneNumber: e.target.value })} />
              </div>
              <div className="field">
                <label>Education / Degree<span className="req">*</span></label>
                <input required value={editing.degree} onChange={(e) => setEditing({ ...editing, degree: e.target.value })} />
              </div>
              {targetRole === 'DOCTOR' && (
                <div className="field">
                  <label>Clinic Timings</label>
                  <input
                    value={editing.clinicTimings || ''}
                    onChange={(e) => setEditing({ ...editing, clinicTimings: e.target.value })}
                  />
                </div>
              )}
              <div className="field">
                <label>Upload / Replace Degree Certificate</label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setEditUploadErr('');
                    try {
                      const uploaded = await readAndUploadCertificate(file);
                      setEditing((prev) =>
                        prev ? { ...prev, degreeCertificateName: uploaded.fileName, degreeCertificateUrl: uploaded.url } : prev
                      );
                    } catch (err) {
                      setEditUploadErr(err instanceof Error ? err.message : 'Upload failed.');
                    }
                  }}
                />
              </div>
              {targetRole !== 'DOCTOR' && (
                <div className="field">
                  <label>Upload / Replace Experience Certificate</label>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setEditUploadErr('');
                      try {
                        const uploaded = await readAndUploadCertificate(file);
                        setEditing((prev) =>
                          prev ? { ...prev, experienceCertificateName: uploaded.fileName, experienceCertificateUrl: uploaded.url } : prev
                        );
                      } catch (err) {
                        setEditUploadErr(err instanceof Error ? err.message : 'Upload failed.');
                      }
                    }}
                  />
                </div>
              )}
            </div>
            {editUploadErr && (
              <div className="badge flow-badge-ALERT" style={{ padding: '6px 10px', borderRadius: 8, marginTop: 8 }}>
                {editUploadErr}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button
                className="btn btn-sm btn-primary"
                onClick={async () => {
                  setEditUploadErr('');
                  if (!editing.name.trim() || !editing.degree.trim()) {
                    setEditUploadErr('Name and Education / Degree are required.');
                    return;
                  }
                  if (!Number.isFinite(editing.age) || editing.age < 18 || editing.age > 100) {
                    setEditUploadErr('Age must be between 18 and 100.');
                    return;
                  }
                  if (!editing.sex) {
                    setEditUploadErr('Sex is required.');
                    return;
                  }
                  if (editing.phoneNumber.replace(/[^0-9]/g, '').length < 7) {
                    setEditUploadErr('Please enter a valid phone number.');
                    return;
                  }
                  const ok = await confirm({
                    title: 'Update Staff Profile',
                    message: `Save changes to ${editing.name.trim()}'s profile?`,
                    confirmLabel: 'Confirm Update',
                    variant: 'primary',
                  });
                  if (!ok) return;
                  upsertStaff({
                    ...editing,
                    name: editing.name.trim(),
                    degree: editing.degree.trim(),
                    phoneNumber: editing.phoneNumber.trim(),
                  });
                  setEditing(null);
                }}
              >
                <CheckCircle2 size={13} /> Save Changes
              </button>
              <button className="btn btn-sm" onClick={() => setEditing(null)}>
                Cancel
              </button>
            </div>
          </>
        )}
      </CenterModal>

      {previewDoc && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            zIndex: 60,
            display: 'grid',
            placeItems: 'center',
            padding: 16,
          }}
        >
          <div className="card" style={{ width: '100%', maxWidth: 820, maxHeight: '90vh', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <strong style={{ fontSize: 15 }}>{previewDoc.title}</strong>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{previewDoc.fileName}</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <a className="btn btn-sm btn-primary" href={previewDoc.url} target="_blank" rel="noreferrer">
                  Open / Download
                </a>
                <button type="button" className="btn btn-sm" onClick={() => setPreviewDoc(null)}>
                  Close
                </button>
              </div>
            </div>
            <div style={{ flex: 1, minHeight: 360, maxHeight: '72vh', overflow: 'auto', border: '1px solid var(--border-subtle)', borderRadius: 8, background: '#f8fafc', display: 'grid', placeItems: 'center' }}>
              {previewDoc.url.toLowerCase().endsWith('.pdf') ? (
                <iframe title={previewDoc.title} src={previewDoc.url} style={{ width: '100%', height: '68vh', border: 0 }} />
              ) : (
                <img src={previewDoc.url} alt={previewDoc.title} style={{ maxWidth: '100%', maxHeight: '68vh', objectFit: 'contain' }} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
