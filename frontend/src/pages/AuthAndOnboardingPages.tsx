import React, { useState } from 'react';
import { Building2, CheckCircle2, ClipboardCheck, Database, KeyRound, LogIn, RefreshCw, ShieldCheck } from '../components/Icons';
import { useEopd } from '../context/EopdContext';
import { ROLE_META, canEdit } from '../data/rbac';
import { ClinicRegistration, Role } from '../types/eopd';

export const OpenEmrConnectionCard: React.FC = () => {
  const { openemr, syncing, checkOpenEmrServer, registerOAuthClient, connectOpenEmr, disconnectOpenEmr, syncFromOpenEmr } = useEopd();
  const [site, setSite] = useState(openemr.site || 'default');
  const [username, setUsername] = useState(openemr.username || 'admin');
  const [password, setPassword] = useState('pass');
  const [clientId, setClientId] = useState(openemr.clientId || '');
  const [clientSecret, setClientSecret] = useState(openemr.clientSecret || '');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleTest = async () => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const info = await checkOpenEmrServer(site);
      setStatusMsg(`OpenEMR Docker reachable (${info.scopesCount} OAuth2 scopes advertised).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRegister = async () => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const reg = await registerOAuthClient(site);
      setClientId(reg.clientId);
      setClientSecret(reg.clientSecret);
      setStatusMsg('OAuth2 Client registered on OpenEMR. Now click Connect & Sync (if approval is enabled in OpenEMR, approve the client under Administration > System > API Clients first).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      await connectOpenEmr({ username, password, clientId, clientSecret, site });
      setStatusMsg('Connected to OpenEMR REST API and synced Patients, Facilities & Drugs.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSync = async () => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await syncFromOpenEmr();
      setStatusMsg(`Synced ${res.patientsSynced} patients, ${res.encountersSynced} encounters & ${res.drugsSynced} drugs from OpenEMR.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Database size={16} /> OpenEMR Backend Connection (Docker: localhost:8300)
          </h3>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Proxied via <code>/openemr-proxy</code> → <code>http://localhost:8300</code> (OAuth2 + Standard REST API).
          </p>
        </div>
        <span className={`badge ${openemr.connected ? 'flow-badge-DOCTOR' : 'flow-badge-PENDING'}`}>
          {openemr.connected ? 'Connected' : 'Not Connected'}
        </span>
      </div>

      <form onSubmit={handleConnect} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="form-grid">
          <div className="field">
            <label>OpenEMR Site</label>
            <input value={site} onChange={(e) => setSite(e.target.value)} />
          </div>
          <div className="field">
            <label>OpenEMR Username</label>
            <input required value={username} onChange={(e) => setUsername(e.target.value)} />
          </div>
          <div className="field">
            <label>OpenEMR Password</label>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="field">
            <label>OAuth2 Client ID (auto-registers if blank)</label>
            <input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="Auto-generated on click" />
          </div>
          <div className="field">
            <label>OAuth2 Client Secret</label>
            <input value={clientSecret} onChange={(e) => setClientSecret(e.target.value)} placeholder="Optional / auto-filled" />
          </div>
        </div>

        {(errorMsg || openemr.lastError) && (
          <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
            {errorMsg || openemr.lastError}
          </div>
        )}

        {statusMsg && (
          <div className="badge flow-badge-DOCTOR" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
            {statusMsg}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={handleTest}>
            Test OpenEMR Server
          </button>
          <button type="button" className="btn btn-sm flow-badge-FORMS" onClick={handleRegister}>
            1. Register OAuth2 Client
          </button>
          <button type="submit" disabled={syncing} className="btn btn-sm btn-primary">
            2. {syncing ? 'Connecting...' : 'Connect & Sync OpenEMR'}
          </button>
          {openemr.connected && (
            <>
              <button type="button" disabled={syncing} className="btn btn-sm flow-badge-DOCTOR" onClick={handleSync}>
                <RefreshCw size={13} /> Sync Now
              </button>
              <button type="button" className="btn btn-sm" onClick={disconnectOpenEmr}>
                Disconnect
              </button>
            </>
          )}
        </div>
      </form>

      <div style={{ marginTop: 12, padding: 10, borderRadius: 8, background: 'var(--bg-muted)', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
        <strong>One-time OpenEMR Setup (at http://localhost:8300):</strong> Log in as <code>admin</code> / <code>pass</code> → go to{' '}
        <b>Administration → Config → Connectors</b> → enable <b>OpenEMR Standard REST API</b>, set <b>OAuth2 Password Grant</b> to <b>On</b>, set{' '}
        <b>Site Address</b> to <code>http://localhost:8300</code>, and click <b>Save</b>.
      </div>
    </div>
  );
};

export const SignupLoginPage: React.FC = () => {
  const { staff, loginUser, navigate } = useEopd();
  const [username, setUsername] = useState('admin');
  const [selectedRole, setSelectedRole] = useState<Role>('ADMIN');
  const [msg, setMsg] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    if (selectedRole === 'ADMIN') {
      loginUser({
        role: 'ADMIN',
        name: username.trim() || 'Clinic Admin',
        username: username.trim() || 'admin',
      });
      return;
    }

    const q = username.trim().toLowerCase();
    const roleStaff = staff.filter((s) => s.role === selectedRole);
    const matched = roleStaff.find(
      (s) => !q || (s.loginUsername || '').toLowerCase() === q || s.name.toLowerCase().includes(q)
    );

    if (!matched) {
      setMsg(
        `No ${ROLE_META[selectedRole].label} registered yet matching "${username || 'any'}". Register on ${ROLE_META[selectedRole].label} Signup first.`
      );
      return;
    }
    if (!matched.verified || !matched.consentSigned) {
      setMsg('Account is pending Admin verification & individual consent. Redirecting to Approval Pending Page.');
      navigate('Approval_Pending_Page');
      return;
    }
    loginUser({
      role: matched.role,
      name: matched.name,
      username: matched.loginUsername || matched.name,
    });
  };

  const verifiedStaff = staff.filter((s) => s.verified && s.consentSigned);

  return (
    <div style={{ maxWidth: 680, margin: '12px auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20 }}>E-OPD · App Signup / Login</h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              Sign in as an existing verified user or start a New Clinic / Staff Registration.
            </p>
          </div>
          <span className="badge flow-badge-FORMS">OpenEHR</span>
        </div>

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <label>Select Role</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(Object.keys(ROLE_META) as Role[]).map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setSelectedRole(r)}
                  className={`btn btn-sm ${selectedRole === r ? 'btn-primary' : ''}`}
                >
                  {ROLE_META[r].label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label>Login Username (issued by Admin)</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. dr.onkar, nurse.ananya, lab.karthik, pharm.meera"
              />
            </div>
            <div className="field">
              <label>Password</label>
              <input type="password" defaultValue="" placeholder="Enter password" />
            </div>
          </div>

          {msg && (
            <div className="badge flow-badge-PENDING" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
              {msg}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary">
              <LogIn size={15} /> Login as {ROLE_META[selectedRole].shortLabel}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => navigate('Clinic_Registration_Form')}
            >
              <Building2 size={15} /> New Clinic / Self Registration →
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8 }}>Verified Accounts (1-Click Sign In)</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <button
            className="btn btn-sm flow-badge-ADMIN"
            onClick={() => loginUser({ role: 'ADMIN', name: 'Clinic Admin', username: 'admin' })}
          >
            Admin (admin)
          </button>
          {verifiedStaff.map((s) => (
            <button
              key={s.id}
              className={`btn btn-sm ${ROLE_META[s.role].badgeClass}`}
              onClick={() =>
                loginUser({
                  role: s.role,
                  name: s.name,
                  username: s.loginUsername || s.name,
                })
              }
            >
              {s.name} ({ROLE_META[s.role].shortLabel})
            </button>
          ))}
        </div>

        <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8 }}>Staff Signups (Separate Pages)</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-sm flow-badge-DOCTOR" onClick={() => navigate('Doctor_Signup_page')}>
            Doctor Signup
          </button>
          <button className="btn btn-sm flow-badge-NURSE" onClick={() => navigate('Nurse/Staff_Signup_page')}>
            Nurse / Staff Signup
          </button>
          <button className="btn btn-sm flow-badge-LAB_TECH" onClick={() => navigate('Lab_Technician_Signup_page')}>
            Lab Technician Signup
          </button>
          <button className="btn btn-sm flow-badge-PHARMACIST" onClick={() => navigate('Pharmacist_Signup_page')}>
            Pharmacist Signup
          </button>
        </div>
      </div>

      <OpenEmrConnectionCard />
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
      <OpenEmrConnectionCard />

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
