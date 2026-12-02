import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Edit3, Eye, Plus } from '../components/Icons';
import { useEopd } from '../context/EopdContext';
import { ROLE_META, canEdit } from '../data/rbac';
import { SlideDrawer } from '../components/SlideDrawer';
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
  const pendingStaffCount = staff.filter((s) => !s.verified || !s.consentSigned).length;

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
      {/* Step-by-Step Patient Story Flow Bar (Page 3) */}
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
      </div>

      {/* KPI Row */}
      <div className="kpi-grid">
        <div className="kpi-card" style={{ borderLeftColor: '#caaa00' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Patients & Visits</span>
          <strong style={{ fontSize: 24 }}>{patients.length} / {visits.length}</strong>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Registered Patients / Clinic Visits</span>
        </div>
        <div className="kpi-card" style={{ borderLeftColor: '#5a9e1a' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>E-Prescriptions</span>
          <strong style={{ fontSize: 24 }}>{prescriptions.length}</strong>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{labReports.length} Lab Reports</span>
        </div>
        <div className="kpi-card" style={{ borderLeftColor: '#0e9aa7' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Team & Inventory</span>
          <strong style={{ fontSize: 24 }}>{staff.length} / {inventory.length}</strong>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{pendingStaffCount} Pending Verification</span>
        </div>
        <div className="kpi-card" style={{ borderLeftColor: '#FF0000' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Warnings & Alerts</span>
          <strong style={{ fontSize: 24, color: '#dc2626' }}>{alerts.filter((a) => !a.acknowledged).length}</strong>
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

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-sm flow-badge-NURSE" onClick={() => navigate('New_Patient_Signup_page')}>
            <Plus size={14} /> New Patient Registration
          </button>
          <button className="btn btn-sm flow-badge-PENDING" onClick={() => navigate('Approval_Pending_Page')}>
            Approval & Consent ({pendingStaffCount})
          </button>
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
                <p style={{ margin: '0 0 10px' }}>No clinic visits recorded yet.</p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn btn-sm flow-badge-NURSE" onClick={() => navigate('New_Patient_Signup_page')}>
                    Register New Patient (MRN)
                  </button>
                  <button className="btn btn-sm flow-badge-FORMS" onClick={() => navigate('Clinic_Registration_Form')}>
                    Register Clinic
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Lists (Page 2) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <strong style={{ fontSize: 14, display: 'block', marginBottom: 8 }}>Lists (Flowchart Page 2)</strong>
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
              <button
                className="btn flow-badge-LAB_TECH"
                onClick={() => {
                  setDrawerVisit(null);
                  navigate('Lab_Report_Entry_Page');
                }}
              >
                Lab Requests & Report Generation
              </button>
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
            </div>
          </div>
        )}
      </SlideDrawer>
    </div>
  );
};

interface StaffRolePageProps {
  targetRole: Exclude<Role, 'ADMIN'>;
  profilePage: PageId;
}

export const StaffSignupPage: React.FC<StaffRolePageProps> = ({ targetRole, profilePage }) => {
  const { upsertStaff, navigate } = useEopd();
  const isDoctor = targetRole === 'DOCTOR';
  const meta = ROLE_META[targetRole];

  const [name, setName] = useState('');
  const [age, setAge] = useState(30);
  const [sex, setSex] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [degree, setDegree] = useState('');
  const [degreeCert, setDegreeCert] = useState('degree_certificate.pdf');
  const [phone, setPhone] = useState('');
  const [regNo, setRegNo] = useState('');
  const [timings, setTimings] = useState('09:00 AM - 05:00 PM');
  const [eRxService, setERxService] = useState(true);
  const [expYears, setExpYears] = useState('3 Years');
  const [expCert, setExpCert] = useState('experience_certificate.pdf');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const member: StaffMember = {
      id: `${targetRole.slice(0, 3)}-${Date.now().toString().slice(-4)}`,
      role: targetRole,
      name,
      age,
      sex,
      degree,
      degreeCertificateName: degreeCert,
      phoneNumber: phone,
      ...(isDoctor
        ? {
            registrationNumber: regNo,
            clinicTimings: timings,
            ePrescriptionService: eRxService,
          }
        : {
            experienceYears: expYears,
            experienceCertificateName: expCert,
          }),
      verified: false,
      credentialsCreated: false,
      credentialsShared: false,
      consentSigned: false,
    };
    upsertStaff(member);
    navigate('Approval_Pending_Page');
  };

  return (
    <div className="card" style={{ maxWidth: 760, borderTop: `5px solid ${meta.colorHex}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>{meta.label} Registration</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Exact flowchart registration attributes. Submits for Admin verification, login issuance & consent.
          </p>
        </div>
        <span className={`badge ${meta.badgeClass}`}>{meta.shortLabel}</span>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-grid">
          <div className="field">
            <label>Name</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={`Enter ${meta.label} name`} />
          </div>
          <div className="field">
            <label>Age</label>
            <input type="number" min={18} required value={age} onChange={(e) => setAge(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Sex</label>
            <select value={sex} onChange={(e) => setSex(e.target.value as 'Male' | 'Female' | 'Other')}>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="field">
            <label>Phone Number</label>
            <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile number" />
          </div>
          <div className="field">
            <label>Degree</label>
            <input required value={degree} onChange={(e) => setDegree(e.target.value)} placeholder={isDoctor ? 'M.B.B.S., M.D.' : 'B.Sc / DMLT / B.Pharm'} />
          </div>
          <div className="field">
            <label>Upload Degree Certificate</label>
            <input
              type="file"
              onChange={(e) => setDegreeCert(e.target.files?.[0]?.name || 'degree_certificate.pdf')}
            />
          </div>

          {isDoctor ? (
            <>
              <div className="field">
                <label>Registration Number</label>
                <input required value={regNo} onChange={(e) => setRegNo(e.target.value)} placeholder="Medical Council Reg. No." />
              </div>
              <div className="field">
                <label>Clinic Timings</label>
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
              <div className="field">
                <label>Experience</label>
                <input required value={expYears} onChange={(e) => setExpYears(e.target.value)} placeholder="e.g. 4 Years" />
              </div>
              <div className="field">
                <label>Upload Experience Certificate</label>
                <input
                  type="file"
                  onChange={(e) => setExpCert(e.target.files?.[0]?.name || 'experience_certificate.pdf')}
                />
              </div>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="submit" className="btn btn-primary">
            Register {meta.shortLabel} → Pending Verification
          </button>
          <button type="button" className="btn" onClick={() => navigate(profilePage)}>
            View {meta.shortLabel} Profiles
          </button>
        </div>
      </form>
    </div>
  );
};

export const StaffProfilePage: React.FC<{
  targetRole: Exclude<Role, 'ADMIN'>;
  signupPage: PageId;
}> = ({ targetRole, signupPage }) => {
  const { currentRole, staff, upsertStaff, navigate } = useEopd();
  const meta = ROLE_META[targetRole];
  const members = staff.filter((s) => s.role === targetRole);
  const canModify =
    currentRole === 'ADMIN' ||
    (currentRole === 'DOCTOR' && targetRole === 'DOCTOR' && canEdit(currentRole, 'staff_profiles'));
  const [editing, setEditing] = useState<StaffMember | null>(null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card" style={{ borderTop: `5px solid ${meta.colorHex}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>{meta.label} Profiles</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {currentRole === 'ADMIN'
                ? 'Admin Dashboard VIEW/EDIT access enabled.'
                : `${ROLE_META[currentRole].shortLabel} access: ${canModify ? 'Edit enabled' : 'READ ONLY'}`}
            </p>
          </div>
          <button className="btn btn-sm btn-primary" onClick={() => navigate(signupPage)}>
            <Plus size={14} /> Add {meta.shortLabel}
          </button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name & Contact</th>
                <th>Age / Sex</th>
                <th>Degree & Certificate</th>
                <th>{targetRole === 'DOCTOR' ? 'Reg No. / Timings / E-Rx' : 'Experience & Certificate'}</th>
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
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{m.degreeCertificateName}</div>
                  </td>
                  <td>
                    {targetRole === 'DOCTOR' ? (
                      <div style={{ fontSize: 12.5 }}>
                        <div>Reg: {m.registrationNumber}</div>
                        <div>{m.clinicTimings}</div>
                        <div>E-Rx Service: {m.ePrescriptionService ? 'Yes' : 'No'}</div>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12.5 }}>
                        <div>{m.experienceYears}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{m.experienceCertificateName}</div>
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${m.verified && m.consentSigned ? 'flow-badge-DOCTOR' : 'flow-badge-PENDING'}`}>
                      {m.verified && m.consentSigned ? 'Active' : 'Pending'}
                    </span>
                  </td>
                  <td>
                    {canModify ? (
                      <button className="btn btn-sm" onClick={() => setEditing(m)}>
                        <Edit3 size={12} /> View / Edit
                      </button>
                    ) : (
                      <span className="badge" style={{ background: '#f1f5f9' }}>
                        <Eye size={11} /> READ
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div className="card" style={{ borderLeft: `5px solid ${meta.colorHex}` }}>
          <strong style={{ display: 'block', marginBottom: 10 }}>Edit {editing.name}</strong>
          <div className="form-grid">
            <div className="field">
              <label>Name</label>
              <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </div>
            <div className="field">
              <label>Phone Number</label>
              <input value={editing.phoneNumber} onChange={(e) => setEditing({ ...editing, phoneNumber: e.target.value })} />
            </div>
            <div className="field">
              <label>Degree</label>
              <input value={editing.degree} onChange={(e) => setEditing({ ...editing, degree: e.target.value })} />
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
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button
              className="btn btn-sm btn-primary"
              onClick={() => {
                upsertStaff(editing);
                setEditing(null);
              }}
            >
              <CheckCircle2 size={13} /> Save Changes
            </button>
            <button className="btn btn-sm" onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
