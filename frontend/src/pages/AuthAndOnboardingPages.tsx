import React, { useState } from 'react';
import { eopdDb } from '../api/eopdDbClient';
import { CheckCircle2, ClipboardCheck, Database, Edit3, KeyRound, LogIn, RefreshCw, ShieldCheck } from '../components/Icons';
import { CenterModal } from '../components/CenterModal';
import { useConfirm } from '../components/ConfirmDialog';
import { PasswordInput } from '../components/PasswordInput';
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
            <Database size={16} /> System Status
          </h3>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Active clinic session.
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
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [resetFullName, setResetFullName] = useState('');
  const [resetPhone, setResetPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setSuccessMsg('');
    if (phoneNumber.replace(/[^0-9]/g, '').length < 7 || !password) {
      setMsg('Please enter a valid phone number and password.');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithJwt(phoneNumber.trim(), password);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Invalid phone number or password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setSuccessMsg('');
    if (resetPhone.replace(/[^0-9]/g, '').length < 7) {
      setMsg('Please enter a valid registered phone number.');
      return;
    }
    if (!resetFullName.trim() || newPassword.length < 4) {
      setMsg('Full name and a new password (min 4 characters) are required.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await eopdDb.auth.resetPassword(resetPhone.trim(), resetFullName.trim(), newPassword);
      setSuccessMsg(res.message);
      setPhoneNumber(resetPhone.trim());
      setPassword('');
      setResetFullName('');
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
          {mode === 'reset' && (
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              Verify your registered phone number and full name to set a new password
            </p>
          )}
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label>Phone Number<span className="req">*</span></label>
              <input
                type="tel"
                required
                autoComplete="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Enter your registered phone number"
              />
            </div>

            <div className="field">
              <label>Password<span className="req">*</span></label>
              <PasswordInput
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
            <div className="req-note">Fields marked with <span className="req">*</span> are required.</div>
          </form>
        ) : (
          <form onSubmit={handleReset} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label>Registered Phone Number<span className="req">*</span></label>
              <input
                type="tel"
                required
                value={resetPhone}
                onChange={(e) => setResetPhone(e.target.value)}
                placeholder="10-digit registered mobile number"
              />
            </div>

            <div className="field">
              <label>Full Name<span className="req">*</span></label>
              <input
                required
                value={resetFullName}
                onChange={(e) => setResetFullName(e.target.value)}
                placeholder="Enter your registered full name"
              />
            </div>

            <div className="field">
              <label>New Password (min 4 characters)<span className="req">*</span></label>
              <PasswordInput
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
            <div className="req-note">Fields marked with <span className="req">*</span> are required.</div>
          </form>
        )}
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
          <h2 style={{ margin: 0, fontSize: 18 }}>Clinic Registration</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Submit establishment details for verification and onboarding.
          </p>
        </div>
        <span className="badge flow-badge-FORMS">ADMIN / ENTITY</span>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-grid">
          <div className="field">
            <label>Registration Mode</label>
            <select
              value={form.registrationType}
              onChange={(e) => setForm({ ...form, registrationType: e.target.value as ClinicRegistration['registrationType'] })}
            >
              <option value="Clinic">Clinic</option>
              <option value="Self Registration">Self Registration</option>
            </select>
          </div>
          <div className="field">
            <label>Owner / Applicant Name<span className="req">*</span></label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="field">
            <label>Establishment Name<span className="req">*</span></label>
            <input required value={form.establishmentName} onChange={(e) => setForm({ ...form, establishmentName: e.target.value })} />
          </div>
          <div className="field">
            <label>Establishment Registration Number<span className="req">*</span></label>
            <input required value={form.establishmentRegNumber} onChange={(e) => setForm({ ...form, establishmentRegNumber: e.target.value })} />
          </div>
          <div className="field">
            <label>Facility Required</label>
            <input value={form.facilityRequired} onChange={(e) => setForm({ ...form, facilityRequired: e.target.value })} />
          </div>
          <div className="field">
            <label>Number of Beds</label>
            <input type="number" min={0} value={form.bedCount} onChange={(e) => setForm({ ...form, bedCount: Number(e.target.value) })} />
          </div>
        </div>

        <div className="form-grid">
          <div className="field">
            <label>Bio-Waste Disposal Facility Opted?</label>
            <select value={form.bioWasteOpted ? 'yes' : 'no'} onChange={(e) => setForm({ ...form, bioWasteOpted: e.target.value === 'yes' })}>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
          {form.bioWasteOpted && (
            <div className="field">
              <label>Name of Disposal Facilitator</label>
              <input value={form.disposalFacilitatorName} onChange={(e) => setForm({ ...form, disposalFacilitatorName: e.target.value })} />
            </div>
          )}
          <div className="field">
            <label>Have Pharmacy Facility?</label>
            <select value={form.hasPharmacy ? 'yes' : 'no'} onChange={(e) => setForm({ ...form, hasPharmacy: e.target.value === 'yes' })}>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
          <div className="field">
            <label>Have Lab Facility?</label>
            <select value={form.hasLab ? 'yes' : 'no'} onChange={(e) => setForm({ ...form, hasLab: e.target.value === 'yes' })}>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
        </div>

        <div className="form-grid">
          <div className="field">
            <label>Nursing Staff</label>
            <input
              type="number"
              min={0}
              value={form.staffCounts.nurses}
              onChange={(e) => setForm({ ...form, staffCounts: { ...form.staffCounts, nurses: Number(e.target.value) } })}
            />
          </div>
          <div className="field">
            <label>Pharmacists</label>
            <input
              type="number"
              min={0}
              value={form.staffCounts.pharmacists}
              onChange={(e) => setForm({ ...form, staffCounts: { ...form.staffCounts, pharmacists: Number(e.target.value) } })}
            />
          </div>
          <div className="field">
            <label>Lab Technicians</label>
            <input
              type="number"
              min={0}
              value={form.staffCounts.labTechs}
              onChange={(e) => setForm({ ...form, staffCounts: { ...form.staffCounts, labTechs: Number(e.target.value) } })}
            />
          </div>
          <div className="field">
            <label>Other Staff</label>
            <input
              type="number"
              min={0}
              value={form.staffCounts.otherStaff}
              onChange={(e) => setForm({ ...form, staffCounts: { ...form.staffCounts, otherStaff: Number(e.target.value) } })}
            />
          </div>
          <div className="field">
            <label>Number of Doctors</label>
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
                <label>Doctor {idx + 1} Name</label>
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
            <label>Pharmacy DIN Number</label>
            <input value={form.pharmacyDIN} onChange={(e) => setForm({ ...form, pharmacyDIN: e.target.value })} />
          </div>
          <div className="field">
            <label>GSTIN Number</label>
            <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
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
        <div className="req-note">Fields marked with <span className="req">*</span> are required.</div>
      </form>
    </div>
  );
};

export const ApprovalPendingPage: React.FC = () => {
  const { loggedInUser, currentRole, clinic, staff, approveClinic, verifyAndCreateCredentials, signStaffConsent, navigate } = useEopd();
  const [passwords, setPasswords] = useState<Record<string, string>>({});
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
              Verify staff details, issue login credentials, and collect individual consent.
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
          <span className="badge flow-badge-FORMS">Consent &amp; Credentials</span>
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
                        <span style={{ fontSize: 12, fontFamily: 'monospace' }}>Login: {m.phoneNumber || m.loginUsername}</span>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
                          {m.phoneNumber}
                        </span>
                        <PasswordInput
                          style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12, width: 130 }}
                          placeholder="password"
                          value={passwords[m.id] || ''}
                          onChange={(e) => setPasswords({ ...passwords, [m.id]: e.target.value })}
                        />
                        <button
                          className="btn btn-sm btn-primary"
                          disabled={!isAdminSession || (passwords[m.id] || '').length < 4}
                          title={!isAdminSession ? 'Admin login required' : 'Enter a password (min 4 chars) to create login'}
                          onClick={() =>
                            verifyAndCreateCredentials(
                              m.id,
                              m.phoneNumber.replace(/[^0-9]/g, '') || m.id,
                              passwords[m.id]
                            )
                          }
                        >
                          <KeyRound size={12} /> Verify &amp; Issue Login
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
            <div><strong>Login Phone:</strong> {consentMember.phoneNumber || consentMember.loginUsername || 'Pending Admin issuance'}</div>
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
  const { currentRole, clinic, staff, saveClinic } = useEopd();
  const canEditClinic = canEdit(currentRole, 'clinic');
  const confirm = useConfirm();
  const [editingClinic, setEditingClinic] = useState<ClinicRegistration | null>(null);
  const doctors = staff.filter((s) => s.role === 'DOCTOR');
  const nurseCount = staff.filter((s) => s.role === 'NURSE').length;
  const labCount = staff.filter((s) => s.role === 'LAB_TECH').length;
  const pharmCount = staff.filter((s) => s.role === 'PHARMACIST').length;
  const doctorNames = doctors.length > 0 ? doctors.map((d) => d.name) : (clinic.doctorNames || []).filter(Boolean);

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 10, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>{clinic.establishmentName}</h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            {clinic.registrationType} · Owner: {clinic.name} · Reg No: {clinic.establishmentRegNumber}
          </p>
        </div>
        {canEditClinic && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setEditingClinic({ ...clinic })}
          >
            <Edit3 size={13} /> Edit
          </button>
        )}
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
          <strong>{doctors.length || clinic.doctorCount || 0} Doctors</strong>
          <span style={{ fontSize: 12 }}>
            {nurseCount || clinic.staffCounts?.nurses || 0} Nurses · {labCount || clinic.staffCounts?.labTechs || 0} Lab · {pharmCount || clinic.staffCounts?.pharmacists || 0} Pharm
          </span>
          {doctorNames.length > 0 && (
            <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 4 }}>
              Doctors: {doctorNames.join(', ')}
            </span>
          )}
        </div>
        <div className="kpi-card">
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Bio-Waste Disposal</span>
          <strong>{clinic.bioWasteOpted ? 'Opted' : 'Not Opted'}</strong>
          <span style={{ fontSize: 12 }}>{clinic.disposalFacilitatorName || '-'}</span>
        </div>
      </div>

      <CenterModal
        open={Boolean(editingClinic && canEditClinic)}
        title="Edit Clinic Profile"
        badge={<span className="badge">CLINIC</span>}
        onClose={() => setEditingClinic(null)}
      >
        {editingClinic && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await confirm({
                title: 'Update Clinic Profile',
                message: `Save updated clinic details for ${editingClinic.establishmentName}?`,
                confirmLabel: 'Confirm Update',
                variant: 'primary',
              });
              if (!ok) return;
              saveClinic(editingClinic);
              setEditingClinic(null);
            }}
          >
            <div className="form-grid">
              <div className="field">
                <label>Establishment Name<span className="req">*</span></label>
                <input
                  required
                  value={editingClinic.establishmentName}
                  onChange={(e) => setEditingClinic({ ...editingClinic, establishmentName: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Owner / Authorized Name<span className="req">*</span></label>
                <input
                  required
                  value={editingClinic.name}
                  onChange={(e) => setEditingClinic({ ...editingClinic, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Establishment Reg No.</label>
                <input
                  value={editingClinic.establishmentRegNumber}
                  onChange={(e) => setEditingClinic({ ...editingClinic, establishmentRegNumber: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Contact Number</label>
                <input
                  value={editingClinic.contactNumber}
                  onChange={(e) => setEditingClinic({ ...editingClinic, contactNumber: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Pharmacy DIN</label>
                <input
                  value={editingClinic.pharmacyDIN}
                  onChange={(e) => setEditingClinic({ ...editingClinic, pharmacyDIN: e.target.value })}
                />
              </div>
              <div className="field">
                <label>GSTIN</label>
                <input
                  value={editingClinic.gstin}
                  onChange={(e) => setEditingClinic({ ...editingClinic, gstin: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Bed Count</label>
                <input
                  type="number"
                  min={0}
                  value={editingClinic.bedCount}
                  onChange={(e) => setEditingClinic({ ...editingClinic, bedCount: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label>Bio-Waste Disposal Facilitator</label>
                <input
                  value={editingClinic.disposalFacilitatorName}
                  onChange={(e) => setEditingClinic({ ...editingClinic, disposalFacilitatorName: e.target.value })}
                />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Address</label>
                <input
                  value={editingClinic.address}
                  onChange={(e) => setEditingClinic({ ...editingClinic, address: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button type="submit" className="btn btn-sm btn-primary">
                Save Changes
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setEditingClinic(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </CenterModal>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { currentRole, clinic, saveClinic, resetDemoData } = useEopd();
  const editable = canEdit(currentRole, 'clinic');
  const confirm = useConfirm();
  const [facilitatorDraft, setFacilitatorDraft] = useState(clinic.disposalFacilitatorName);

  return (
    <div style={{ maxWidth: 780, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <SystemStatusCard />

      <div className="card">
        <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>Settings Page</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="field">
          <label>Bio-Waste Disposal Facilitator</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              style={{ flex: '1 1 240px' }}
              disabled={!editable}
              value={facilitatorDraft}
              onChange={(e) => setFacilitatorDraft(e.target.value)}
            />
            {editable && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={facilitatorDraft.trim() === clinic.disposalFacilitatorName}
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Update Disposal Facilitator',
                    message: `Save "${facilitatorDraft.trim()}" as the clinic Bio-Waste Disposal Facilitator?`,
                    confirmLabel: 'Confirm Update',
                    variant: 'primary',
                  });
                  if (!ok) return;
                  saveClinic({ ...clinic, disposalFacilitatorName: facilitatorDraft.trim() });
                }}
              >
                Save Update
              </button>
            )}
          </div>
        </div>

        <div style={{ paddingTop: 10, borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Refresh clinic records.
          </span>
          <button className="btn btn-sm btn-primary" onClick={resetDemoData}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>
      </div>
    </div>
  );
};
