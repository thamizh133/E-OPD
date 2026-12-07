import React, { useState } from 'react';
import { eopdDb } from '../api/eopdDbClient';
import { PasswordInput } from '../components/PasswordInput';
import { Eye, FileText, FlaskConical, HeartPulse, KeyRound, LogIn, Printer, Receipt, Users } from '../components/Icons';
import { useEopd } from '../context/EopdContext';
import { computeBmi, formatLabStatusLabel, isLabReportReady } from '../utils/clinical';

export const PatientLoginPage: React.FC = () => {
  const { loginPatientWithJwt, navigate } = useEopd();
  const [mode, setMode] = useState<'login' | 'reset'>('login');

  // Login state
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  // Reset password state
  const [resetPhone, setResetPhone] = useState('');
  const [resetDob, setResetDob] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    if (!userId.trim() || !password) {
      setErrMsg('Please enter your Phone Number and Password.');
      return;
    }
    if (userId.replace(/[^0-9]/g, '').length < 7) {
      setErrMsg('Please enter a valid Phone Number.');
      return;
    }
    setSubmitting(true);
    try {
      await loginPatientWithJwt(userId.trim(), password);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Invalid User ID or Password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    setResetSuccess('');
    if (resetPhone.replace(/[^0-9]/g, '').length < 7) {
      setErrMsg('Please enter a valid registered phone number.');
      return;
    }
    if (!resetDob.trim() || newPassword.length < 4) {
      setErrMsg('Date of Birth and a new password (min 4 characters) are required.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await eopdDb.patientAuth.resetPassword(resetPhone.trim(), resetDob.trim(), newPassword);
      setResetSuccess(res.message);
      setUserId(resetPhone.trim());
      setPassword('');
      setResetDob('');
      setNewPassword('');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '36px auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ padding: 28 }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 44,
              height: 44,
              borderRadius: 12,
              background: '#0284c7',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: 14,
              marginBottom: 10,
            }}
          >
            PT
          </div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>
            {mode === 'login' ? 'Patient Portal Sign In' : 'Reset Patient Password'}
          </h2>
          {mode === 'reset' && (
            <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Verify your Phone Number and Date of Birth to set a new password.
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
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="Enter your registered phone number"
              />
            </div>
            <div className="field">
              <label>Password<span className="req">*</span></label>
              <PasswordInput
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="DDMMYYYY or your custom password"
              />
            </div>

            {errMsg && (
              <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
                {errMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '10px 14px', fontSize: 14 }}
            >
              <LogIn size={15} /> {submitting ? 'Signing in...' : 'Sign In'}
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setErrMsg('');
                  setResetSuccess('');
                  setMode('reset');
                }}
              >
                <KeyRound size={13} /> Reset Password
              </button>
              <button type="button" className="btn btn-sm" onClick={() => navigate('Signup_Login')}>
                Staff Login →
              </button>
            </div>
            <div className="req-note">Fields marked with <span className="req">*</span> are required.</div>
            <div className="note-box">
              <strong>Note:</strong> Default User ID is your Phone Number and Password is your Date of Birth (DDMMYYYY, e.g. 12122004).
            </div>
          </form>
        ) : (
          <form onSubmit={handleReset} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label>Phone Number<span className="req">*</span></label>
              <input
                type="tel"
                required
                value={resetPhone}
                onChange={(e) => setResetPhone(e.target.value)}
                placeholder="Registered 10-digit phone number"
              />
            </div>
            <div className="field">
              <label>Date of Birth (DOB)<span className="req">*</span></label>
              <input
                type="date"
                required
                value={resetDob}
                onChange={(e) => setResetDob(e.target.value)}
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

            {errMsg && (
              <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
                {errMsg}
              </div>
            )}
            {resetSuccess && (
              <div className="badge flow-badge-DOCTOR" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
                {resetSuccess}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '10px 14px', fontSize: 14 }}
            >
              <KeyRound size={15} /> {submitting ? 'Updating...' : 'Verify & Update Password'}
            </button>

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setErrMsg('');
                setMode('login');
              }}
            >
              ← Back to Patient Sign In
            </button>
            <div className="req-note">Fields marked with <span className="req">*</span> are required.</div>
          </form>
        )}
      </div>
    </div>
  );
};

export const PatientPortalPage: React.FC = () => {
  const { loggedInUser, patients, visits, prescriptions, labReports, bills, navigate } = useEopd();

  const mrn = loggedInUser?.patientMrn || patients[0]?.mrn;
  const pt = patients.find((p) => p.mrn === mrn) || patients[0];

  if (!pt) {
    return (
      <div className="card">
        <p style={{ color: 'var(--text-muted)' }}>Loading your medical records...</p>
      </div>
    );
  }

  const bmiInfo = computeBmi(pt.weightKg, pt.heightCm);
  const myVisits = visits.filter((v) => v.patientMrn === pt.mrn);
  const myRx = prescriptions.filter((r) => r.patientMrn === pt.mrn);
  const myLabs = labReports.filter((l) => l.patientMrn === pt.mrn);
  const myBills = bills.filter((b) => b.patientMrn === pt.mrn);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={18} /> {pt.name}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              MRN: <b>{pt.mrn}</b> · {pt.age} Y / {pt.sex} · DOB: {pt.dob || '-'} · Phone: {pt.phoneNumber}
            </p>
          </div>
          <span className="badge flow-badge-FORMS">
            <Eye size={12} /> View Only Portal
          </span>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Address</span>
            <strong style={{ fontSize: 13 }}>{pt.address}</strong>
          </div>
          <div className="kpi-card">
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Height / Weight / BMI</span>
            <strong style={{ fontSize: 13 }}>{pt.heightCm} cm · {pt.weightKg} kg · {bmiInfo.bmi} ({bmiInfo.category})</strong>
          </div>
          <div className="kpi-card">
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Allergies</span>
            <strong style={{ fontSize: 13, color: pt.allergies ? '#dc2626' : undefined }}>{pt.allergies || 'None recorded'}</strong>
          </div>
          <div className="kpi-card">
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Differently Abled</span>
            <strong style={{ fontSize: 13 }}>{pt.differentlyAbled ? 'Yes' : 'No'}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
          <button className="btn btn-sm flow-badge-NURSE" onClick={() => navigate('Patient_Records_Page')}>
            <HeartPulse size={13} /> Visits ({myVisits.length}) &amp; Prescriptions ({myRx.length})
          </button>
          <button className="btn btn-sm flow-badge-LAB_TECH" onClick={() => navigate('Patient_Reports_Page')}>
            <FlaskConical size={13} /> Lab Test Reports ({myLabs.length})
          </button>
          <button className="btn btn-sm flow-badge-PHARMACIST" onClick={() => navigate('Patient_Bills_Page')}>
            <Receipt size={13} /> Pharmacy Bills ({myBills.length})
          </button>
        </div>
      </div>

      <div className="card">
        <strong style={{ display: 'block', marginBottom: 10, fontSize: 15 }}>Disease &amp; Medication History</strong>
        <table className="data-table">
          <thead>
            <tr>
              <th>Condition</th>
              <th>Status</th>
              <th>Medications</th>
            </tr>
          </thead>
          <tbody>
            {pt.diseaseHistory.map((d) => (
              <tr key={d.disease}>
                <td style={{ fontWeight: 600 }}>{d.disease}</td>
                <td>
                  <span className={`badge ${d.active ? 'flow-badge-PENDING' : ''}`}>{d.active ? 'Active' : 'No'}</span>
                </td>
                <td>{d.medications || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const PatientRecordsPage: React.FC = () => {
  const { loggedInUser, patients, visits, prescriptions, setSelectedPrescriptionId, navigate } = useEopd();
  const mrn = loggedInUser?.patientMrn || patients[0]?.mrn;
  const myVisits = visits.filter((v) => v.patientMrn === mrn);
  const myRx = prescriptions.filter((r) => r.patientMrn === mrn);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, fontSize: 15 }}>
          <HeartPulse size={16} /> My Visits &amp; Vitals ({myVisits.length})
        </strong>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Visit ID</th>
                <th>Date</th>
                <th>Complaints</th>
                <th>Vitals</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {myVisits.map((v) => (
                <tr key={v.id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{v.id}</td>
                  <td>{new Date(v.createdAt).toLocaleDateString()}</td>
                  <td>{v.complaints}</td>
                  <td style={{ fontSize: 12 }}>
                    Temp {v.tempF}°F · SpO2 {v.spo2}% · PR {v.pr} · BP {v.bp}
                  </td>
                  <td>
                    <span className="badge flow-badge-NURSE">{v.stage.replace(/_/g, ' ')}</span>
                  </td>
                </tr>
              ))}
              {myVisits.length === 0 && (
                <tr><td colSpan={5} style={{ color: 'var(--text-muted)' }}>No visits recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, fontSize: 15 }}>
          <FileText size={16} /> My E-Prescriptions ({myRx.length})
        </strong>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Rx ID</th>
                <th>Date</th>
                <th>Diagnosis</th>
                <th>Doctor</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {myRx.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.id}</td>
                  <td>{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td>{r.diagnosis}</td>
                  <td>{r.referredBy}</td>
                  <td>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        setSelectedPrescriptionId(r.id);
                        navigate('E_Prescription_View');
                      }}
                    >
                      <Printer size={13} /> View / Print
                    </button>
                  </td>
                </tr>
              ))}
              {myRx.length === 0 && (
                <tr><td colSpan={5} style={{ color: 'var(--text-muted)' }}>No prescriptions yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const PatientReportsPage: React.FC = () => {
  const { loggedInUser, patients, labReports, setSelectedLabReportId, navigate } = useEopd();
  const mrn = loggedInUser?.patientMrn || patients[0]?.mrn;
  const myLabs = labReports.filter((l) => l.patientMrn === mrn);

  return (
    <div className="card">
      <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, fontSize: 15 }}>
        <FlaskConical size={16} /> My Lab Test Reports ({myLabs.length})
      </strong>
      <div style={{ overflowX: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Report ID</th>
              <th>Test</th>
              <th>Referred By</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {myLabs.map((l) => (
              <tr key={l.id}>
                <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{l.id}</td>
                <td>{l.testName} ({l.testMode})</td>
                <td>{l.referredByDoctor}</td>
                <td><span className="badge flow-badge-LAB_TECH">{formatLabStatusLabel(l.status)}</span></td>
                <td>
                  {isLabReportReady(l.status) ? (
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        setSelectedLabReportId(l.id);
                        navigate('Lab_Report_Print_Page');
                      }}
                    >
                      <Printer size={13} /> View / Print
                    </button>
                  ) : (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Pending</span>
                  )}
                </td>
              </tr>
            ))}
            {myLabs.length === 0 && (
              <tr><td colSpan={5} style={{ color: 'var(--text-muted)' }}>No lab reports yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const PatientBillsPage: React.FC = () => {
  const { loggedInUser, patients, bills } = useEopd();
  const mrn = loggedInUser?.patientMrn || patients[0]?.mrn;
  const myBills = bills.filter((b) => b.patientMrn === mrn);

  return (
    <div className="card">
      <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, fontSize: 15 }}>
        <Receipt size={16} /> My Pharmacy Bills ({myBills.length})
      </strong>
      <div style={{ overflowX: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Sale ID</th>
              <th>Date</th>
              <th>Items</th>
              <th>Payment</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {myBills.map((b) => (
              <tr key={b.saleId}>
                <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{b.saleId}</td>
                <td>{new Date(b.createdAt).toLocaleDateString()}</td>
                <td>{b.items.map((i) => `${i.brandName} × ${i.billableCount}`).join(', ')}</td>
                <td>{b.paymentMode}</td>
                <td style={{ fontWeight: 700 }}>₹{b.totalAmount.toFixed(2)}</td>
              </tr>
            ))}
            {myBills.length === 0 && (
              <tr><td colSpan={5} style={{ color: 'var(--text-muted)' }}>No pharmacy bills yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
