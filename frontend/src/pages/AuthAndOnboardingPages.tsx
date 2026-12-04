import React, { useState } from 'react';
import { eopdDb } from '../api/eopdDbClient';
import { Building2, CheckCircle2, ClipboardCheck, Database, KeyRound, LogIn, RefreshCw, ShieldCheck } from '../components/Icons';
import { useEopd } from '../context/EopdContext';
import { ROLE_META, canEdit } from '../data/rbac';
import { ClinicRegistration } from '../types/eopd';

export const SystemStatusCard: React.FC = () => {
  const { resetDemoData } = useEopd();
  const [status, setStatus] = useState<'checking' | 'connected' | 'error'>('connected');

  const checkHealth = async () => {
    setStatus('checking');
    try {
      const res = await fetch('/eopd-api/health', { credentials: 'include' });
      const data = await res.json();
      setStatus(res.ok && data.ok ? 'connected' : 'error');
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Database size={16} /> Clinical Database &amp; Auth Status
          </h3>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Managed server-side via authenticated API session.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className={`badge ${status === 'connected' ? 'flow-badge-DOCTOR' : status === 'checking' ? 'flow-badge-PENDING' : 'flow-badge-ALERT'}`}>
            {status === 'connected' ? 'Connected' : status === 'checking' ? 'Checking...' : 'Unavailable'}
          </span>
          <button type="button" className="btn btn-sm" onClick={checkHealth}>
            Check Health
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={resetDemoData}>
            <RefreshCw size={13} /> Refresh Data
          </button>
        </div>
      </div>
    </div>
  );
};

export const SignupLoginPage: React.FC = () => {
  const { loginWithJwt, navigate } = useEopd();
  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [resetUsername, setResetUsername] = useState('');
  const [resetPhone, setResetPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setSuccessMsg('');
    if (!username.trim() || !password) {
      setMsg('Please enter your username and password.');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithJwt(username.trim(), password);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Invalid username or password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await eopdDb.auth.resetPassword(resetUsername.trim(), resetPhone.trim(), newPassword);
      setSuccessMsg(res.message);
      setUsername(resetUsername.trim());
      setPassword('');
      setResetPhone('');
      setNewPassword('');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 460, margin: '36px auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card" style={{ padding: 28 }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 44,
              height: 44,
              borderRadius: 12,
              background: '#0f172a',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: 15,
              marginBottom: 10,
            }}
          >
            E-OPD
          </div>
          <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>
            {mode === 'login' ? 'Sign in to E-OPD' : 'Reset Staff Password'}
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            {mode === 'login'
              ? 'Unified clinical portal for Admin, Doctors, Nurses, Lab & Pharmacy'
              : 'Verify your username and registered phone number to set a new password'}
          </p>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label>Username</label>
              <input
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
              />
            </div>

            <div className="field">
              <label>Password</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>

            {msg && (
              <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
                {msg}
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '10px 14px', fontSize: 14 }}>
              <LogIn size={15} /> {submitting ? 'Signing in...' : 'Sign In'}
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setMsg('');
                  setSuccessMsg('');
                  setMode('reset');
                }}
              >
                <KeyRound size={13} /> Reset Password
              </button>
              <button type="button" className="btn btn-sm" onClick={() => navigate('Patient_Login_Page')}>
                Patient Portal →
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleReset} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label>Username</label>
              <input
                required
                value={resetUsername}
                onChange={(e) => setResetUsername(e.target.value)}
                placeholder="e.g. dr.arjun, nurse.ananya, admin"
              />
            </div>

            <div className="field">
              <label>Registered Phone Number</label>
              <input
                required
                value={resetPhone}
                onChange={(e) => setResetPhone(e.target.value)}
                placeholder="10-digit registered mobile number"
              />
            </div>

            <div className="field">
              <label>New Password (min 4 characters)</label>
              <input
                type="password"
                required
                minLength={4}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
              />
            </div>

            {msg && (
              <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
                {msg}
              </div>
            )}
            {successMsg && (
              <div className="badge flow-badge-DOCTOR" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
                {successMsg}
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '10px 14px', fontSize: 14 }}>
              <KeyRound size={15} /> {submitting ? 'Updating...' : 'Verify & Update Password'}
            </button>

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setMsg('');
                setMode('login');
              }}
            >
              ← Back to Sign In
            </button>
          </form>
        )}
      </div>

      <div className="card" style={{ padding: 18 }}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10, color: 'var(--text-secondary)' }}>
          New Clinic or Staff Onboarding
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm flow-badge-FORMS"
            onClick={() => navigate('Clinic_Registration_Form')}
          >
            <Building2 size={13} /> Clinic Registration
          </button>
          <button type="button" className="btn btn-sm flow-badge-DOCTOR" onClick={() => navigate('Doctor_Signup_page')}>
            Doctor Signup
          </button>
          <button type="button" className="btn btn-sm flow-badge-NURSE" onClick={() => navigate('Nurse/Staff_Signup_page')}>
            Nurse Signup
          </button>
          <button type="button" className="btn btn-sm flow-badge-LAB_TECH" onClick={() => navigate('Lab_Technician_Signup_page')}>
            Lab Tech Signup
          </button>
          <button type="button" className="btn btn-sm flow-badge-PHARMACIST" onClick={() => navigate('Pharmacist_Signup_page')}>
            Pharmacist Signup
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => navigate('Patient_Login_Page')}>
            Patient Portal Login →
          </button>
        </div>
      </div>
    </div>
  );
};

export const ClinicRegistrationPage: React.FC = () => {
  const { loggedInUser, clinic, saveClinic, navigate } = useEopd();
  const [form, setForm] = useState<ClinicRegistration>(clinic);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveClinic({ ...form, approvalStatus: 'Pending', submittedAt: new Date().toISOString() });
    navigate('Approval_Pending_Page');
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>New Clinic Details Form (13 Onboarding Attributes)</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            On submission, routes to Form Approval Pending Page; on approval, opens Admin Dashboard.
          </p>
        </div>
        <span className="badge flow-badge-FORMS">ADMIN / ENTITY</span>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-grid">
          <div className="field">
            <label>1.1 Registration Mode</label>
            <select
              value={form.registrationType}
              onChange={(e) => setForm({ ...form, registrationType: e.target.value as ClinicRegistration['registrationType'] })}
            >
              <option value="Clinic">Clinic</option>
              <option value="Self Registration">Self Registration</option>
            </select>
          </div>
          <div className="field">
            <label>1. Owner / Applicant Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="field">
            <label>2. Establishment Name</label>
            <input required value={form.establishmentName} onChange={(e) => setForm({ ...form, establishmentName: e.target.value })} />
          </div>
          <div className="field">
            <label>3. Establishment Registration Number</label>
            <input required value={form.establishmentRegNumber} onChange={(e) => setForm({ ...form, establishmentRegNumber: e.target.value })} />
          </div>
          <div className="field">
            <label>4. Facility Required</label>
            <input value={form.facilityRequired} onChange={(e) => setForm({ ...form, facilityRequired: e.target.value })} />
          </div>
          <div className="field">
            <label>13. Number of Beds</label>
            <input type="number" min={0} value={form.bedCount} onChange={(e) => setForm({ ...form, bedCount: Number(e.target.value) })} />
          </div>
        </div>

        <div className="form-grid">
          <div className="field">
            <label>5. Bio-Waste Disposal Facility Opted?</label>
            <select value={form.bioWasteOpted ? 'yes' : 'no'} onChange={(e) => setForm({ ...form, bioWasteOpted: e.target.value === 'yes' })}>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
          {form.bioWasteOpted && (
            <div className="field">
              <label>5.1 Name of Disposal Facilitator</label>
              <input value={form.disposalFacilitatorName} onChange={(e) => setForm({ ...form, disposalFacilitatorName: e.target.value })} />
            </div>
          )}
          <div className="field">
            <label>6. Have Pharmacy Facility?</label>
            <select value={form.hasPharmacy ? 'yes' : 'no'} onChange={(e) => setForm({ ...form, hasPharmacy: e.target.value === 'yes' })}>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
          <div className="field">
            <label>7. Have Lab Facility?</label>
            <select value={form.hasLab ? 'yes' : 'no'} onChange={(e) => setForm({ ...form, hasLab: e.target.value === 'yes' })}>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
        </div>

        <div className="form-grid">
          <div className="field">
            <label>8.1 Nursing Staffs</label>
            <input
              type="number"
              min={0}
              value={form.staffCounts.nurses}
              onChange={(e) => setForm({ ...form, staffCounts: { ...form.staffCounts, nurses: Number(e.target.value) } })}
            />
          </div>
          <div className="field">
            <label>8.2 Pharmacists</label>
            <input
              type="number"
              min={0}
              value={form.staffCounts.pharmacists}
              onChange={(e) => setForm({ ...form, staffCounts: { ...form.staffCounts, pharmacists: Number(e.target.value) } })}
            />
          </div>
          <div className="field">
            <label>8.3 Lab Technicians</label>
            <input
              type="number"
              min={0}
              value={form.staffCounts.labTechs}
              onChange={(e) => setForm({ ...form, staffCounts: { ...form.staffCounts, labTechs: Number(e.target.value) } })}
            />
          </div>
          <div className="field">
            <label>8.4 Other Staffs</label>
            <input
              type="number"
              min={0}
              value={form.staffCounts.otherStaff}
              onChange={(e) => setForm({ ...form, staffCounts: { ...form.staffCounts, otherStaff: Number(e.target.value) } })}
            />
          </div>
          <div className="field">
            <label>9. Number of Doctors (Register for each doctor name)</label>
            <input
              type="number"
              min={1}
              max={25}
              value={form.doctorCount}
              onChange={(e) => {
                const count = Math.max(1, Number(e.target.value) || 1);
                const prevNames = form.doctorNames || [];
                const nextNames = Array.from({ length: count }, (_, i) => prevNames[i] || '');
                setForm({ ...form, doctorCount: count, doctorNames: nextNames });
              }}
            />
          </div>
        </div>

        {form.doctorCount > 0 && (
          <div className="form-grid">
            {Array.from({ length: form.doctorCount }, (_, idx) => (
              <div className="field" key={`doc-name-${idx}`}>
                <label>9.{idx + 1} Doctor {idx + 1} Name</label>
                <input
                  value={(form.doctorNames || [])[idx] || ''}
                  onChange={(e) => {
                    const next = Array.from({ length: form.doctorCount }, (_, i) => (form.doctorNames || [])[i] || '');
                    next[idx] = e.target.value;
                    setForm({ ...form, doctorNames: next });
                  }}
                  placeholder={`Dr. Name ${idx + 1}`}
                />
              </div>
            ))}
          </div>
        )}

        <div className="form-grid">
          <div className="field">
            <label>10. Pharmacy DIN Number</label>
            <input value={form.pharmacyDIN} onChange={(e) => setForm({ ...form, pharmacyDIN: e.target.value })} />
          </div>
          <div className="field">
            <label>11. GSTIN Number</label>
            <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
          </div>
          <div className="field">
            <label>12. Facilities Needed in App (Inventory)</label>
            <select
              value={form.inventoryMode}
              onChange={(e) => setForm({ ...form, inventoryMode: e.target.value as ClinicRegistration['inventoryMode'] })}
            >
              <option value="Self Made Inventory">12.1 Self Made Inventory</option>
              <option value="Inventory assistance">12.2 Inventory assistance</option>
            </select>
          </div>
          <div className="field">
            <label>Clinic Address</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="field">
            <label>Contact Number</label>
            <input value={form.contactNumber} onChange={(e) => setForm({ ...form, contactNumber: e.target.value })} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="submit" className="btn btn-primary">
            Submit Clinic Form → Approval Pending
          </button>
          {loggedInUser && (
            <button type="button" className="btn" onClick={() => navigate('Clinic_Profile_Page')}>
              View Clinic Profile
            </button>
          )}
        </div>
      </form>
    </div>
  );
};

export const ApprovalPendingPage: React.FC = () => {
  const { loggedInUser, currentRole, clinic, staff, approveClinic, verifyAndCreateCredentials, signStaffConsent, navigate } = useEopd();
  const [usernames, setUsernames] = useState<Record<string, string>>({});
  const [consentTargetId, setConsentTargetId] = useState<string | null>(null);
  const [consentAgreed, setConsentAgreed] = useState(false);
  const isAdminSession = Boolean(loggedInUser && currentRole === 'ADMIN');
  const consentMember = staff.find((s) => s.id === consentTargetId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Form Approval Pending, Credentials & Consent</h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              Flowchart Gate: Verify details → Create & share Login Credentials → Get individual Consent Form.
            </p>
          </div>
          <span className="badge flow-badge-PENDING">Clinic Status: {clinic.approvalStatus}</span>
        </div>

        <div style={{ marginTop: 14, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>
            <strong>{clinic.establishmentName}</strong> ({clinic.establishmentRegNumber}) · DIN: {clinic.pharmacyDIN} · GSTIN: {clinic.gstin}
          </span>
          {clinic.approvalStatus === 'Pending' && isAdminSession && (
            <button
              className="btn btn-sm btn-primary"
              onClick={() => {
                approveClinic();
                navigate('Admin_Dashboard_Page');
              }}
            >
              <CheckCircle2 size={14} /> Approve Clinic → Open Admin Dashboard
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <strong style={{ fontSize: 15 }}>Team Verification & Individual Consent Tracker</strong>
          <span className="badge flow-badge-FORMS">TASK: Create CONSENT form</span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Role</th>
                <th>Degree / Reg</th>
                <th>Verification & Credentials</th>
                <th>Team Consent Form</th>
              </tr>
            </thead>
            <tbody>
              {staff.map((m) => (
                <tr key={m.id}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{m.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{m.phoneNumber}</div>
                  </td>
                  <td>
                    <span className={`badge ${ROLE_META[m.role].badgeClass}`}>{ROLE_META[m.role].shortLabel}</span>
                  </td>
                  <td>
                    <div>{m.degree}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      Cert: {m.degreeCertificateName || 'Uploaded'}
                      {m.registrationNumber ? ` · Reg: ${m.registrationNumber}` : ''}
                    </div>
                  </td>
                  <td>
                    {m.verified ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <span className="badge flow-badge-DOCTOR">
                          <ShieldCheck size={11} /> Verified & Shared
                        </span>
                        <span style={{ fontSize: 12, fontFamily: 'monospace' }}>User: {m.loginUsername}</span>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <input
                          style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12, width: 130 }}
                          placeholder="username"
                          value={usernames[m.id] ?? m.name.toLowerCase().replace(/[^a-z]+/g, '.')}
                          onChange={(e) => setUsernames({ ...usernames, [m.id]: e.target.value })}
                        />
                        <button
                          className="btn btn-sm btn-primary"
                          disabled={!isAdminSession}
                          onClick={() =>
                            verifyAndCreateCredentials(
                              m.id,
                              usernames[m.id] || m.name.toLowerCase().replace(/[^a-z]+/g, '.')
                            )
                          }
                        >
                          <KeyRound size={12} /> Verify & Share
                        </button>
                      </div>
                    )}
                  </td>
                  <td>
                    {m.consentSigned ? (
                      <span className="badge flow-badge-DOCTOR">
                        <ClipboardCheck size={11} /> Consent Signed
                      </span>
                    ) : (
                      <button
                        className="btn btn-sm flow-badge-PENDING"
                        onClick={() => {
                          setConsentAgreed(false);
                          setConsentTargetId(m.id);
                        }}
                      >
                        <ClipboardCheck size={12} /> Open Consent Form
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {consentMember && (
        <div className="card" style={{ border: '2px solid #e3c800' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong style={{ fontSize: 15 }}>Individual Team Consent Form — {consentMember.name}</strong>
            <span className="badge flow-badge-PENDING">CONSENT FORM</span>
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.6, background: 'var(--bg-muted)', padding: 12, borderRadius: 8, marginBottom: 12 }}>
            <div><strong>Establishment:</strong> {clinic.establishmentName} ({clinic.establishmentRegNumber || 'Pending Reg'})</div>
            <div><strong>Team Member:</strong> {consentMember.name} · Role: <b>{ROLE_META[consentMember.role].label}</b> · Degree: {consentMember.degree}</div>
            <div><strong>Login Username:</strong> {consentMember.loginUsername || 'Pending Admin issuance'}</div>
            <p style={{ margin: '8px 0 0' }}>
              I hereby confirm that my submitted degree/registration/experience details are accurate, and I consent to operate under{' '}
              <b>{clinic.establishmentName}</b>&apos;s E-OPD clinical workflow, role-based access controls, and patient data privacy standards.
            </p>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 12 }}>
            <input type="checkbox" checked={consentAgreed} onChange={(e) => setConsentAgreed(e.target.checked)} />
            I have read and agree to the E-OPD Individual Consent terms.
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-sm btn-primary"
              disabled={!consentAgreed}
              onClick={() => {
                signStaffConsent(consentMember.id);
                setConsentTargetId(null);
                setConsentAgreed(false);
              }}
            >
              <ClipboardCheck size={13} /> Accept & Sign Consent
            </button>
            <button className="btn btn-sm" onClick={() => setConsentTargetId(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const ClinicProfilePage: React.FC = () => {
  const { clinic, navigate } = useEopd();
  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>{clinic.establishmentName}</h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            {clinic.registrationType} · Owner: {clinic.name} · Reg No: {clinic.establishmentRegNumber}
          </p>
        </div>
        <button className="btn btn-sm btn-primary" onClick={() => navigate('Clinic_Registration_Form')}>
          Edit Clinic Details
        </button>
      </div>
      <div className="kpi-grid">
        <div className="kpi-card">
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Pharmacy DIN / GSTIN</span>
          <strong>{clinic.pharmacyDIN}</strong>
          <span style={{ fontSize: 12 }}>{clinic.gstin}</span>
        </div>
        <div className="kpi-card">
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Facilities & Beds</span>
          <strong>{clinic.bedCount} Beds</strong>
          <span style={{ fontSize: 12 }}>
            Pharmacy: {clinic.hasPharmacy ? 'Yes' : 'No'} · Lab: {clinic.hasLab ? 'Yes' : 'No'}
          </span>
        </div>
        <div className="kpi-card">
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Staff Allocation</span>
          <strong>{clinic.doctorCount} Doctors</strong>
          <span style={{ fontSize: 12 }}>
            {clinic.staffCounts.nurses} Nurses · {clinic.staffCounts.labTechs} Lab · {clinic.staffCounts.pharmacists} Pharm
          </span>
          {clinic.doctorNames && clinic.doctorNames.filter(Boolean).length > 0 && (
            <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 4 }}>
              Doctors: {clinic.doctorNames.filter(Boolean).join(', ')}
            </span>
          )}
        </div>
        <div className="kpi-card">
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Bio-Waste Disposal</span>
          <strong>{clinic.bioWasteOpted ? 'Opted' : 'Not Opted'}</strong>
          <span style={{ fontSize: 12 }}>{clinic.disposalFacilitatorName || '-'}</span>
        </div>
      </div>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { currentRole, clinic, saveClinic, resetDemoData } = useEopd();
  const editable = canEdit(currentRole, 'clinic');

  return (
    <div style={{ maxWidth: 780, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <SystemStatusCard />

      <div className="card">
        <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>Settings Page</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="field">
          <label>App Inventory Mode (Attribute 12)</label>
          <select
            disabled={!editable}
            value={clinic.inventoryMode}
            onChange={(e) =>
              saveClinic({ ...clinic, inventoryMode: e.target.value as ClinicRegistration['inventoryMode'] })
            }
          >
            <option value="Self Made Inventory">12.1 Self Made Inventory</option>
            <option value="Inventory assistance">12.2 Inventory assistance</option>
          </select>
        </div>

        <div className="field">
          <label>Bio-Waste Disposal Facilitator (Attribute 5.1)</label>
          <input
            disabled={!editable}
            value={clinic.disposalFacilitatorName}
            onChange={(e) => saveClinic({ ...clinic, disposalFacilitatorName: e.target.value })}
          />
        </div>

        <div style={{ paddingTop: 10, borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Refresh all E-OPD records directly from the live MariaDB backend.
          </span>
          <button className="btn btn-sm btn-primary" onClick={resetDemoData}>
            <RefreshCw size={13} /> Reload from DB
          </button>
        </div>
      </div>
      </div>
    </div>
  );
};
