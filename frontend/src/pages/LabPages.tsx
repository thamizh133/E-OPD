import React, { useEffect, useState } from 'react';
import { Edit3, Eye, FlaskConical, Plus, Printer, Search, Trash2 } from '../components/Icons';
import { CenterModal } from '../components/CenterModal';
import { useConfirm } from '../components/ConfirmDialog';
import { useEopd } from '../context/EopdContext';
import { canCreate, canDelete } from '../data/rbac';
import { Barcode } from '../components/Barcode';
import { formatLabStatusLabel, isLabFeePaidForReport, isLabReportReady } from '../utils/clinical';
import { LabReport, LabResultRow } from '../types/eopd';

export const LabReportEntryPage: React.FC = () => {
  const {
    currentRole,
    labReports,
    labCatalog,
    patients,
    bills,
    globalSearch,
    setSelectedLabReportId,
    saveLabReport,
    upsertLabCatalogItem,
    deleteLabCatalogItem,
    navigate,
  } = useEopd();

  const canModifyReport = canCreate(currentRole, 'lab_report');
  const canCrudCatalog = canCreate(currentRole, 'lab_tests_catalog');
  const canDelCatalog = canDelete(currentRole, 'lab_tests_catalog');
  const confirm = useConfirm();

  const [labTab, setLabTab] = useState<'UPCOMING' | 'COMPLETED' | 'ALL'>('UPCOMING');
  const [labSearch, setLabSearch] = useState('');

  const q = (labSearch || globalSearch).trim().toLowerCase();
  const matchingReports = labReports.filter((rep) => {
    if (!q) return true;
    const pt = patients.find((p) => p.mrn === rep.patientMrn);
    return `${rep.id} ${rep.patientMrn} ${pt?.name || ''} ${rep.testName} ${rep.referredByDoctor} ${rep.barcode} ${rep.status}`
      .toLowerCase()
      .includes(q);
  });

  const upcomingReports = matchingReports.filter((rep) => !isLabReportReady(rep.status));
  const completedReports = matchingReports.filter((rep) => isLabReportReady(rep.status));
  const displayedReports =
    labTab === 'UPCOMING' ? upcomingReports : labTab === 'COMPLETED' ? completedReports : matchingReports;

  const unpaidLabCount = labReports.filter(
    (rep) => !isLabFeePaidForReport(rep, bills) && !isLabReportReady(rep.status)
  ).length;

  const [editTest, setEditTest] = useState<{
    id: string;
    name: string;
    mode: 'Grouped' | 'Individual';
    paramName: string;
    paramUnit: string;
    paramRef: string;
  } | null>(null);
  const [newTestName, setNewTestName] = useState('');
  const [newTestMode, setNewTestMode] = useState<'Grouped' | 'Individual'>('Individual');
  const [newParamName, setNewParamName] = useState('');
  const [newParamUnit, setNewParamUnit] = useState('');
  const [newParamRef, setNewParamRef] = useState('');

  const handleSaveTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCrudCatalog || !newTestName) return;
    upsertLabCatalogItem({
      id: `TST-${Date.now().toString().slice(-4)}`,
      name: newTestName,
      mode: newTestMode,
      parameters: [
        { name: newParamName || newTestName, unit: newParamUnit || '-', refRange: newParamRef || '-' },
      ],
    });
    setNewTestName('');
    setNewParamName('');
    setNewParamUnit('');
    setNewParamRef('');
  };

  const handleSaveEditTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCrudCatalog || !editTest || !editTest.name.trim()) return;
    const ok = await confirm({
      title: 'Update Lab Test',
      message: `Save changes to lab catalog test "${editTest.name.trim()}"?`,
      confirmLabel: 'Confirm Update',
      variant: 'primary',
    });
    if (!ok) return;
    const existing = labCatalog.find((t) => t.id === editTest.id);
    const restParams = existing ? existing.parameters.slice(1) : [];
    upsertLabCatalogItem({
      id: editTest.id,
      name: editTest.name.trim(),
      mode: editTest.mode,
      parameters: [
        {
          name: editTest.paramName.trim() || editTest.name.trim(),
          unit: editTest.paramUnit.trim() || '-',
          refRange: editTest.paramRef.trim() || '-',
        },
        ...restParams,
      ],
    });
    setEditTest(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Lab Requests, Sample Collection & Barcode Generation</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Review lab test requests from E-Prescriptions and record or update test reports.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {unpaidLabCount > 0 && (
              <span className="badge flow-badge-ALERT">
                Need to Pay (Pharmacy): {unpaidLabCount}
              </span>
            )}
            <span className="badge flow-badge-LAB_TECH">
              <FlaskConical size={12} /> LAB TECHNICIAN
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 12 }}>
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 380 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            <input
              value={labSearch}
              onChange={(e) => setLabSearch(e.target.value)}
              placeholder="Search Patient Name, MRN, Test, Doctor, or Barcode..."
              style={{ width: '100%', padding: '7px 10px 7px 30px', borderRadius: 6, border: '1px solid var(--border-strong)', fontSize: 13 }}
            />
          </div>

          <div className="filter-pills" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`pill-btn ${labTab === 'UPCOMING' ? 'active' : ''}`}
              onClick={() => setLabTab('UPCOMING')}
            >
              Upcoming Tests ({upcomingReports.length})
            </button>
            <button
              type="button"
              className={`pill-btn ${labTab === 'COMPLETED' ? 'active' : ''}`}
              onClick={() => setLabTab('COMPLETED')}
            >
              Completed ({completedReports.length})
            </button>
            <button
              type="button"
              className={`pill-btn ${labTab === 'ALL' ? 'active' : ''}`}
              onClick={() => setLabTab('ALL')}
            >
              All Records ({matchingReports.length})
            </button>
          </div>
        </div>

        <div style={{ overflowX: 'auto', marginTop: 14 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Barcode &amp; Request</th>
                <th>Patient (MRN)</th>
                <th>Test (Mode)</th>
                <th>Referred By</th>
                <th>Bill Status</th>
                <th>Lab Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayedReports.map((rep) => {
                const pt = patients.find((p) => p.mrn === rep.patientMrn);
                const feePaid = isLabFeePaidForReport(rep, bills) || isLabReportReady(rep.status);
                return (
                  <tr key={rep.id}>
                    <td>
                      <Barcode value={rep.barcode} />
                    </td>
                    <td>
                      <strong>{pt?.name || rep.patientMrn}</strong>
                      <div style={{ fontSize: 11.5, fontFamily: 'monospace' }}>{rep.patientMrn}</div>
                      {pt?.phoneNumber && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Ph: {pt.phoneNumber}</div>
                      )}
                    </td>
                    <td>
                      <strong>{rep.testName}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{rep.testMode}</div>
                    </td>
                    <td>{rep.referredByDoctor}</td>
                    <td>
                      {feePaid ? (
                        <span className="badge flow-badge-DOCTOR">Paid</span>
                      ) : (
                        <div>
                          <span className="badge flow-badge-ALERT">Need to Pay</span>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                            Pay lab bill at Pharmacy
                          </div>
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="badge flow-badge-LAB_TECH">{formatLabStatusLabel(rep.status)}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {rep.status === 'Requested' && canModifyReport && (
                          <button
                            type="button"
                            disabled={!feePaid}
                            title={!feePaid ? 'Patient must pay lab fee at Pharmacy first' : 'Collect sample'}
                            className="btn btn-sm flow-badge-LAB_TECH"
                            onClick={async () => {
                              if (!feePaid) return;
                              const ok = await confirm({
                                title: 'Confirm Sample Collection',
                                message: `Mark sample collected for ${rep.testName} (${pt?.name || rep.patientMrn})?`,
                                confirmLabel: 'Confirm Update',
                                variant: 'primary',
                              });
                              if (!ok) return;
                              saveLabReport({
                                ...rep,
                                status: 'Sample_Collected',
                                sampleCollectedTime: new Date().toISOString(),
                              });
                            }}
                          >
                            Collect Sample
                          </button>
                        )}
                        {canModifyReport && (rep.status === 'Requested' || rep.status === 'Sample_Collected') && (
                          <button
                            type="button"
                            disabled={!feePaid}
                            title={!feePaid ? 'Patient must pay lab fee at Pharmacy first' : 'Enter lab results'}
                            className="btn btn-sm btn-primary"
                            onClick={() => {
                              if (!feePaid) return;
                              setSelectedLabReportId(rep.id);
                              navigate('Lab_Report_Create_Page');
                            }}
                          >
                            Enter Results →
                          </button>
                        )}
                        {isLabReportReady(rep.status) && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              setSelectedLabReportId(rep.id);
                              navigate('Lab_Report_Print_Page');
                            }}
                          >
                            Print
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {displayedReports.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No lab test records found in this view.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User can CRUD Tests (Grouped / Individual) */}
      <div className="card">
        <strong style={{ fontSize: 15, display: 'block', marginBottom: 10 }}>
          Lab Tests Catalog (Grouped / Individual)
        </strong>

        {canCrudCatalog && (
          <form onSubmit={handleSaveTest} className="form-grid" style={{ marginBottom: 14, alignItems: 'end' }}>
            <div className="field">
              <label>Test Name<span className="req">*</span></label>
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
                <Plus size={13} /> Add Test
              </button>
            </div>
            <div className="req-note" style={{ gridColumn: '1 / -1' }}>Fields marked with <span className="req">*</span> are required.</div>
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
                      title="Edit test"
                      onClick={() =>
                        setEditTest({
                          id: t.id,
                          name: t.name,
                          mode: t.mode,
                          paramName: t.parameters[0]?.name || '',
                          paramUnit: t.parameters[0]?.unit || '',
                          paramRef: t.parameters[0]?.refRange || '',
                        })
                      }
                    >
                      <Edit3 size={11} />
                    </button>
                  )}
                  {canDelCatalog && (
                    <button
                      className="btn btn-sm btn-danger"
                      style={{ padding: '2px 5px' }}
                      title="Delete test"
                      onClick={async () => {
                        const ok = await confirm({
                          title: 'Delete Lab Test',
                          message: `Delete "${t.name}" from the Lab Tests Catalog?`,
                          confirmLabel: 'Delete Test',
                          variant: 'danger',
                        });
                        if (ok) deleteLabCatalogItem(t.id);
                      }}
                    >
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

      <CenterModal
        open={Boolean(editTest && canCrudCatalog)}
        title={editTest ? `Edit Lab Test — ${editTest.name}` : 'Edit Lab Test'}
        badge={<span className="badge flow-badge-LAB_TECH">LAB CATALOG</span>}
        maxWidth={600}
        onClose={() => setEditTest(null)}
      >
        {editTest && (
          <form onSubmit={handleSaveEditTest}>
            <div className="form-grid">
              <div className="field">
                <label>Test Name<span className="req">*</span></label>
                <input
                  required
                  value={editTest.name}
                  onChange={(e) => setEditTest({ ...editTest, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Mode (Grouped / Individual)</label>
                <select
                  value={editTest.mode}
                  onChange={(e) => setEditTest({ ...editTest, mode: e.target.value as 'Grouped' | 'Individual' })}
                >
                  <option value="Grouped">Grouped Tests</option>
                  <option value="Individual">Individual Tests</option>
                </select>
              </div>
              <div className="field">
                <label>Primary Parameter</label>
                <input
                  value={editTest.paramName}
                  onChange={(e) => setEditTest({ ...editTest, paramName: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Unit</label>
                <input
                  value={editTest.paramUnit}
                  onChange={(e) => setEditTest({ ...editTest, paramUnit: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Reference Range</label>
                <input
                  value={editTest.paramRef}
                  onChange={(e) => setEditTest({ ...editTest, paramRef: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button type="submit" className="btn btn-sm btn-primary">
                Save Changes
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setEditTest(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </CenterModal>
    </div>
  );
};

export const LabReportCreatePage: React.FC = () => {
  const { currentRole, labReports, patients, bills, selectedLabReportId, setSelectedLabReportId, saveLabReport, navigate } = useEopd();
  const requestedReports = labReports.filter(
    (r) => (r.status === 'Requested' || r.status === 'Sample_Collected') && isLabFeePaidForReport(r, bills)
  );

  const report =
    requestedReports.find((r) => r.id === selectedLabReportId) ||
    requestedReports[0] ||
    null;
  const allowed = canCreate(currentRole, 'lab_report');
  const confirm = useConfirm();

  const [draft, setDraft] = useState<LabReport | null>(report);

  useEffect(() => {
    setDraft(report);
  }, [report?.id]);

  if (!draft) {
    return (
      <div className="card">
        <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>Create Lab Report</h2>
        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
          No paid lab test requests ready. Patients appear here only after lab fees are paid at Pharmacy &amp; Billing.
        </p>
        <button className="btn btn-primary" onClick={() => navigate('Lab_Report_Entry_Page')}>
          Go to Lab Requests
        </button>
      </div>
    );
  }

  const pt = patients.find((p) => p.mrn === draft.patientMrn);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowed) return;
    const ok = await confirm({
      title: 'Save & Publish Lab Report',
      message: `Finalize and save lab report for ${draft.testName} (${pt?.name || draft.patientMrn})?`,
      confirmLabel: 'Confirm Save',
      variant: 'primary',
    });
    if (!ok) return;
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
        <span className="badge flow-badge-LAB_TECH">LAB TECH</span>
      </div>

      <div className="field" style={{ marginBottom: 14 }}>
        <label>Select Requested Patient &amp; Lab Test<span className="req">*</span></label>
        <select
          value={draft.id}
          onChange={(e) => {
            const nextId = e.target.value;
            setSelectedLabReportId(nextId);
            const nextRep = requestedReports.find((r) => r.id === nextId) || null;
            setDraft(nextRep);
          }}
        >
          {requestedReports.map((rep) => {
            const p = patients.find((item) => item.mrn === rep.patientMrn);
            return (
              <option key={rep.id} value={rep.id}>
                {p?.name || rep.patientMrn} ({rep.patientMrn}) — {rep.testName} [{rep.status.replace(/_/g, ' ')}]
              </option>
            );
          })}
        </select>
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
                <th>Result<span className="req">*</span></th>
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
        <div className="req-note">Fields marked with <span className="req">*</span> are required.</div>
      </form>
    </div>
  );
};

export const LabReportPrintPage: React.FC = () => {
  const { currentRole, labReports, patients, globalSearch, selectedLabReportId, setSelectedLabReportId, saveLabReport, navigate } = useEopd();
  const [previewId, setPreviewId] = useState<string | null>(selectedLabReportId || null);

  const q = globalSearch.trim().toLowerCase();
  const filtered = labReports.filter((r) => {
    if (!q) return true;
    const p = patients.find((x) => x.mrn === r.patientMrn);
    return `${r.id} ${r.patientMrn} ${p?.name || ''} ${r.testName} ${r.referredByDoctor}`.toLowerCase().includes(q);
  });

  const report = previewId ? labReports.find((r) => r.id === previewId) || null : null;
  const pt = report ? patients.find((p) => p.mrn === report.patientMrn) : undefined;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card no-print">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Lab Reports</h2>
          {canCreate(currentRole, 'lab_report') && (
            <button className="btn btn-sm btn-primary" onClick={() => navigate('Lab_Report_Entry_Page')}>
              Lab Requests Queue
            </button>
          )}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Report ID</th>
                <th>Patient &amp; MRN</th>
                <th>Test Name</th>
                <th>Referred By</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const p = patients.find((x) => x.mrn === r.patientMrn);
                return (
                  <tr key={r.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.id}</td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{p?.name || r.patientMrn}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{r.patientMrn}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.testName}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{r.testMode}</div>
                    </td>
                    <td>{r.referredByDoctor}</td>
                    <td>
                      <span className={`badge ${isLabReportReady(r.status) ? 'flow-badge-DOCTOR' : 'flow-badge-LAB_TECH'}`}>
                        {formatLabStatusLabel(r.status)}
                      </span>
                    </td>
                    <td>
                      {isLabReportReady(r.status) ? (
                        <button
                          className="btn btn-sm"
                          onClick={() => {
                            setSelectedLabReportId(r.id);
                            setPreviewId(r.id);
                          }}
                        >
                          <Eye size={12} /> View / Print
                        </button>
                      ) : (
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Pending</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No lab reports found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CenterModal
        open={Boolean(report)}
        printable
        maxWidth={880}
        title={report ? `Lab Report · ${report.id} — ${report.testName}` : 'Lab Report'}
        onClose={() => {
          setPreviewId(null);
          setSelectedLabReportId('');
        }}
      >
        {report && (
          <>
            <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              <button
                className="btn btn-sm btn-primary"
                onClick={() => {
                  if (canCreate(currentRole, 'lab_report')) {
                    saveLabReport({ ...report, printedTime: new Date().toISOString(), status: 'Completed' });
                  }
                  setTimeout(() => window.print(), 50);
                }}
              >
                <Printer size={14} /> Print Lab Report
              </button>
              {canCreate(currentRole, 'e_prescription') && (
                <button
                  className="btn btn-sm flow-badge-DOCTOR"
                  onClick={() => {
                    setPreviewId(null);
                    navigate('E_Prescription_Generation');
                  }}
                >
                  Return to Doctor Review
                </button>
              )}
              {canCreate(currentRole, 'billing') && (
                <button
                  className="btn btn-sm flow-badge-PHARMACIST"
                  onClick={() => {
                    setPreviewId(null);
                    navigate('Billing_Page');
                  }}
                >
                  Proceed to Pharmacy / Billing →
                </button>
              )}
              <button
                className="btn btn-sm"
                onClick={() => {
                  setPreviewId(null);
                  setSelectedLabReportId('');
                }}
              >
                Close
              </button>
            </div>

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
          </>
        )}
      </CenterModal>
    </div>
  );
};
