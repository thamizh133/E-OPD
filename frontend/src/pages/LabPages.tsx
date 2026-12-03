import React, { useState } from 'react';
import { Edit3, FlaskConical, Plus, Printer, Trash2 } from '../components/Icons';
import { useEopd } from '../context/EopdContext';
import { canCreate, canDelete } from '../data/rbac';
import { Barcode } from '../components/Barcode';
import { LabReport, LabResultRow } from '../types/eopd';

export const LabReportEntryPage: React.FC = () => {
  const {
    currentRole,
    labReports,
    labCatalog,
    patients,
    selectedLabReportId,
    setSelectedLabReportId,
    saveLabReport,
    upsertLabCatalogItem,
    deleteLabCatalogItem,
    navigate,
  } = useEopd();

  const canModifyReport = canCreate(currentRole, 'lab_report');
  const canCrudCatalog = canCreate(currentRole, 'lab_tests_catalog');
  const canDelCatalog = canDelete(currentRole, 'lab_tests_catalog');

  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [newTestName, setNewTestName] = useState('');
  const [newTestMode, setNewTestMode] = useState<'Grouped' | 'Individual'>('Individual');
  const [newParamName, setNewParamName] = useState('');
  const [newParamUnit, setNewParamUnit] = useState('');
  const [newParamRef, setNewParamRef] = useState('');

  const handleSaveTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCrudCatalog || !newTestName) return;
    const existing = editingTestId ? labCatalog.find((t) => t.id === editingTestId) : undefined;
    const restParams = existing ? existing.parameters.slice(1) : [];
    upsertLabCatalogItem({
      id: editingTestId || `TST-${Date.now().toString().slice(-4)}`,
      name: newTestName,
      mode: newTestMode,
      parameters: [
        { name: newParamName || newTestName, unit: newParamUnit || '-', refRange: newParamRef || '-' },
        ...restParams,
      ],
    });
    setEditingTestId(null);
    setNewTestName('');
    setNewParamName('');
    setNewParamUnit('');
    setNewParamRef('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Lab Requests, Sample Collection & Barcode Generation</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Lab Tech (`READ lab test request` from E-Rx, `CRU` on Test Reports).
            </p>
          </div>
          <span className="badge flow-badge-LAB_TECH">
            <FlaskConical size={12} /> LAB TECHNICIAN
          </span>
        </div>

        <div style={{ overflowX: 'auto', marginTop: 14 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Barcode & Request</th>
                <th>Patient (MRN)</th>
                <th>Test (Mode)</th>
                <th>Referred By</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {labReports.map((rep) => {
                const pt = patients.find((p) => p.mrn === rep.patientMrn);
                return (
                  <tr
                    key={rep.id}
                    style={{ background: rep.id === selectedLabReportId ? 'var(--bg-muted)' : undefined }}
                  >
                    <td>
                      <Barcode value={rep.barcode} />
                    </td>
                    <td>
                      <strong>{pt?.name || rep.patientMrn}</strong>
                      <div style={{ fontSize: 11.5, fontFamily: 'monospace' }}>{rep.patientMrn}</div>
                    </td>
                    <td>
                      <strong>{rep.testName}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{rep.testMode}</div>
                    </td>
                    <td>{rep.referredByDoctor}</td>
                    <td>
                      <span className="badge flow-badge-LAB_TECH">{rep.status.replace(/_/g, ' ')}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {rep.status === 'Requested' && canModifyReport && (
                          <button
                            className="btn btn-sm flow-badge-LAB_TECH"
                            onClick={() =>
                              saveLabReport({
                                ...rep,
                                status: 'Sample_Collected',
                                sampleCollectedTime: new Date().toISOString(),
                              })
                            }
                          >
                            Collect Sample
                          </button>
                        )}
                        <button
                          className="btn btn-sm btn-primary"
                          onClick={() => {
                            setSelectedLabReportId(rep.id);
                            navigate('Lab_Report_Create_Page');
                          }}
                        >
                          Enter Results →
                        </button>
                        <button
                          className="btn btn-sm"
                          onClick={() => {
                            setSelectedLabReportId(rep.id);
                            navigate('Lab_Report_Print_Page');
                          }}
                        >
                          Print
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* User can CRUD Tests (Grouped / Individual) */}
      <div className="card">
        <strong style={{ fontSize: 15, display: 'block', marginBottom: 10 }}>
          Lab Tests Catalog (`User can CRUD Tests` — Grouped / Individual)
        </strong>

        {canCrudCatalog && (
          <form onSubmit={handleSaveTest} className="form-grid" style={{ marginBottom: 14, alignItems: 'end' }}>
            <div className="field">
              <label>Test Name</label>
              <input required value={newTestName} onChange={(e) => setNewTestName(e.target.value)} placeholder="e.g. Thyroid Profile" />
            </div>
            <div className="field">
              <label>Mode (Grouped / Individual)</label>
              <select value={newTestMode} onChange={(e) => setNewTestMode(e.target.value as 'Grouped' | 'Individual')}>
                <option value="Grouped">Grouped Tests</option>
                <option value="Individual">Individual Tests</option>
              </select>
            </div>
            <div className="field">
              <label>Primary Parameter</label>
              <input value={newParamName} onChange={(e) => setNewParamName(e.target.value)} placeholder="e.g. TSH" />
            </div>
            <div className="field">
              <label>Unit / Ref Range</label>
              <div style={{ display: 'flex', gap: 4 }}>
                <input value={newParamUnit} onChange={(e) => setNewParamUnit(e.target.value)} placeholder="mIU/L" />
                <input value={newParamRef} onChange={(e) => setNewParamRef(e.target.value)} placeholder="0.4 - 4.0" />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="submit" className="btn btn-sm btn-primary">
                <Plus size={13} /> {editingTestId ? 'Update Test' : 'Add Test'}
              </button>
              {editingTestId && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setEditingTestId(null);
                    setNewTestName('');
                    setNewParamName('');
                    setNewParamUnit('');
                    setNewParamRef('');
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
          {labCatalog.map((t) => (
            <div key={t.id} className="card" style={{ padding: 12, background: 'var(--bg-muted)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <strong>{t.name}</strong>
                <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                  <span className="badge flow-badge-LAB_TECH">{t.mode}</span>
                  {canCrudCatalog && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ padding: '2px 5px' }}
                      onClick={() => {
                        setEditingTestId(t.id);
                        setNewTestName(t.name);
                        setNewTestMode(t.mode);
                        setNewParamName(t.parameters[0]?.name || '');
                        setNewParamUnit(t.parameters[0]?.unit || '');
                        setNewParamRef(t.parameters[0]?.refRange || '');
                      }}
                    >
                      <Edit3 size={11} />
                    </button>
                  )}
                  {canDelCatalog && (
                    <button className="btn btn-sm" style={{ padding: '2px 5px' }} onClick={() => deleteLabCatalogItem(t.id)}>
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                {t.parameters.map((p) => p.name).join(', ')}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const LabReportCreatePage: React.FC = () => {
  const { currentRole, labReports, patients, selectedLabReportId, saveLabReport, navigate } = useEopd();
  const report = labReports.find((r) => r.id === selectedLabReportId) || labReports[0];
  const allowed = canCreate(currentRole, 'lab_report');

  const [draft, setDraft] = useState<LabReport | null>(report || null);

  if (!draft) {
    return (
      <div className="card">
        <p>No lab report selected.</p>
        <button className="btn btn-primary" onClick={() => navigate('Lab_Report_Entry_Page')}>
          Go to Lab Requests
        </button>
      </div>
    );
  }

  const pt = patients.find((p) => p.mrn === draft.patientMrn);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowed) return;
    saveLabReport({
      ...draft,
      sampleCollectedTime: draft.sampleCollectedTime || new Date().toISOString(),
      reportedTime: new Date().toISOString(),
      status: 'Reported',
    });
    navigate('Lab_Report_Print_Page');
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Lab Report Create Page — {draft.testName}</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Patient: <b>{pt?.name}</b> ({draft.patientMrn}) · Ref. By: {draft.referredByDoctor}
          </p>
        </div>
        <span className="badge flow-badge-LAB_TECH">LAB TECH · CRU</span>
      </div>

      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-grid">
          <div className="field">
            <label>Instrument Name</label>
            <input
              disabled={!allowed}
              value={draft.instrumentName}
              onChange={(e) => setDraft({ ...draft, instrumentName: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Medical Lab Technician Name</label>
            <input disabled={!allowed} value={draft.mltName} onChange={(e) => setDraft({ ...draft, mltName: e.target.value })} />
          </div>
          <div className="field">
            <label>Reviewing Doctor Name</label>
            <input disabled={!allowed} value={draft.doctorName} onChange={(e) => setDraft({ ...draft, doctorName: e.target.value })} />
          </div>
          <div className="field">
            <label>LAB Logo (Picture)</label>
            <input
              type="file"
              accept="image/*"
              disabled={!allowed}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') {
                    setDraft((prev) => (prev ? { ...prev, labLogoDataUrl: reader.result as string } : prev));
                  }
                };
                reader.readAsDataURL(file);
              }}
            />
          </div>
          <div className="field">
            <label>Other Headers (Optional)</label>
            <input
              disabled={!allowed}
              value={draft.otherHeaders || ''}
              onChange={(e) => setDraft({ ...draft, otherHeaders: e.target.value })}
              placeholder="e.g. NABL Accredited · ISO 15189"
            />
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Investigation</th>
                <th>Result</th>
                <th>Flag</th>
                <th>Reference Value</th>
                <th>Unit</th>
              </tr>
            </thead>
            <tbody>
              {draft.results.map((res, idx) => (
                <tr key={res.parameter}>
                  <td style={{ fontWeight: 600 }}>{res.parameter}</td>
                  <td>
                    <input
                      required
                      disabled={!allowed}
                      value={res.value}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          results: draft.results.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)),
                        })
                      }
                    />
                  </td>
                  <td>
                    <select
                      disabled={!allowed}
                      value={res.flag}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          results: draft.results.map((r, i) =>
                            i === idx ? { ...r, flag: e.target.value as LabResultRow['flag'] } : r
                          ),
                        })
                      }
                    >
                      <option value="Normal">Normal</option>
                      <option value="Low">Low</option>
                      <option value="High">High</option>
                      <option value="Borderline">Borderline</option>
                    </select>
                  </td>
                  <td>{res.refRange}</td>
                  <td>{res.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="field">
          <label>Interpretations</label>
          <textarea
            rows={2}
            disabled={!allowed}
            value={draft.interpretations}
            onChange={(e) => setDraft({ ...draft, interpretations: e.target.value })}
          />
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="submit" disabled={!allowed} className="btn btn-primary">
            Save Report → Lab Report Print Page
          </button>
          <button type="button" className="btn" onClick={() => navigate('Lab_Report_Print_Page')}>
            Preview Print
          </button>
        </div>
      </form>
    </div>
  );
};

export const LabReportPrintPage: React.FC = () => {
  const { labReports, patients, selectedLabReportId, setSelectedLabReportId, saveLabReport, navigate } = useEopd();
  const report = labReports.find((r) => r.id === selectedLabReportId) || labReports[0];

  if (!report) {
    return (
      <div className="card">
        <p>No lab reports available.</p>
        <button className="btn btn-primary" onClick={() => navigate('Lab_Report_Entry_Page')}>
          Back to Lab Queue
        </button>
      </div>
    );
  }

  const pt = patients.find((p) => p.mrn === report.patientMrn);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <select
          value={report.id}
          onChange={(e) => setSelectedLabReportId(e.target.value)}
          style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border-strong)' }}
        >
          {labReports.map((r) => {
            const p = patients.find((x) => x.mrn === r.patientMrn);
            return (
              <option key={r.id} value={r.id}>
                {r.id} — {p?.name} ({r.testName})
              </option>
            );
          })}
        </select>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="btn btn-sm btn-primary"
            onClick={() => {
              saveLabReport({ ...report, printedTime: new Date().toISOString(), status: 'Printed' });
              setTimeout(() => window.print(), 50);
            }}
          >
            <Printer size={14} /> Print Lab Report
          </button>
          <button className="btn btn-sm flow-badge-DOCTOR" onClick={() => navigate('E_Prescription_Generation')}>
            Return to Doctor Review
          </button>
          <button className="btn btn-sm flow-badge-PHARMACIST" onClick={() => navigate('Billing_Page')}>
            Proceed to Pharmacy / Billing →
          </button>
        </div>
      </div>

      {/* Printable Pathology Report matching sample 313qH6Ex5Hxromn8UAew-32 */}
      <div className="print-sheet">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '4px solid #0369a1', paddingBottom: 12, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {report.labLogoDataUrl && (
              <img src={report.labLogoDataUrl} alt="Lab Logo" style={{ height: 48, width: 48, objectFit: 'contain', borderRadius: 6 }} />
            )}
            <div>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#0369a1' }}>{report.labName}</div>
              <div style={{ fontSize: 12, color: '#475569' }}>Accurate | Caring | Instant</div>
              <div style={{ fontSize: 11.5 }}>{report.labAddress}</div>
              {report.otherHeaders && (
                <div style={{ fontSize: 11.5, fontWeight: 600, color: '#0f766e' }}>{report.otherHeaders}</div>
              )}
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: 12 }}>
            <div>Ph: {report.labPhone}</div>
            <div style={{ fontWeight: 700, color: '#0369a1' }}>{report.testMode} Investigation</div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, borderBottom: '1px solid #cbd5e1', paddingBottom: 12, marginBottom: 14, fontSize: 12.5 }}>
          <div>
            <strong style={{ fontSize: 15 }}>{pt?.name}</strong>
            <div>Age: {pt?.age} Years · Sex: {pt?.sex}</div>
            <div>MRN: <b>{report.patientMrn}</b></div>
          </div>
          <div>
            <div><strong>Sample Collected At:</strong></div>
            <div>{pt?.address}</div>
            <div><strong>Ref. By:</strong> {report.referredByDoctor}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <Barcode value={report.barcode} />
            <div style={{ fontSize: 11, marginTop: 4 }}>
              Collected: {report.sampleCollectedTime ? new Date(report.sampleCollectedTime).toLocaleString() : 'Pending'}
              <br />
              Reported: {report.reportedTime ? new Date(report.reportedTime).toLocaleString() : 'Pending'}
              <br />
              Printed: {report.printedTime ? new Date(report.printedTime).toLocaleString() : new Date().toLocaleString()}
            </div>
          </div>
        </div>

        <h3 style={{ textAlign: 'center', margin: '0 0 10px', fontSize: 16 }}>{report.testName}</h3>

        <table className="data-table" style={{ marginBottom: 16 }}>
          <thead>
            <tr>
              <th>Investigation</th>
              <th>Result</th>
              <th>Status</th>
              <th>Reference Value</th>
              <th>Unit</th>
            </tr>
          </thead>
          <tbody>
            {report.results.map((r) => (
              <tr key={r.parameter}>
                <td style={{ fontWeight: 600 }}>{r.parameter}</td>
                <td
                  style={{
                    fontWeight: 700,
                    color: r.flag === 'High' ? '#dc2626' : r.flag === 'Low' ? '#0284c7' : r.flag === 'Borderline' ? '#d97706' : '#0f172a',
                  }}
                >
                  {r.value || '-'}
                </td>
                <td>{r.flag}</td>
                <td>{r.refRange}</td>
                <td>{r.unit}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ fontSize: 12.5, lineHeight: 1.6, marginBottom: 24 }}>
          <div><strong>Instruments:</strong> {report.instrumentName}</div>
          <div><strong>Interpretation:</strong> {report.interpretations || '-'}</div>
        </div>

        <div style={{ textAlign: 'center', fontSize: 12, color: '#475569', marginBottom: 24 }}>
          ****End of Report****
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 12, borderTop: '1px solid #cbd5e1', fontSize: 12.5 }}>
          <div>
            <strong>{report.mltName}</strong>
            <div>Medical Lab Technician</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <strong>{report.doctorName}</strong>
            <div>Consulting / Pathologist Signature</div>
          </div>
        </div>
      </div>
    </div>
  );
};
