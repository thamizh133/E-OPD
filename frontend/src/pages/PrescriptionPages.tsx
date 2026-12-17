import React, { useEffect, useState } from 'react';
import { Eye, FileText, Plus, Printer, Trash2 } from '../components/Icons';
import { useEopd } from '../context/EopdContext';
import { canCreate, canDelete } from '../data/rbac';
import { Barcode } from '../components/Barcode';
import { CenterModal } from '../components/CenterModal';
import { useConfirm } from '../components/ConfirmDialog';
import { SearchableSelect } from '../components/SearchableSelect';
import {
  canActorEditRecord,
  canDoctorAttendVisit,
  computeBmi,
  formatClinicalDateTime,
  formatLabStatusLabel,
  formatShortClinicalDate,
  getLoggedInDoctor,
  isVisitAttended,
} from '../utils/clinical';
import { PageId, PrescriptionMedicineRow } from '../types/eopd';

export const EPrescriptionGenerationPage: React.FC = () => {
  const {
    loggedInUser,
    currentRole,
    clinic,
    patients,
    visits,
    prescriptions,
    labReports,
    bills,
    staff,
    inventory,
    labCatalog,
    previousPage,
    selectedVisitId,
    setSelectedVisitId,
    savePrescription,
    navigate,
  } = useEopd();

  const baseAllowed = canCreate(currentRole, 'e_prescription');
  const drugInventory = inventory.filter((i) => i.category === 'Drugs');
  const doctors = staff.filter((s) => s.role === 'DOCTOR');
  const loggedInDoctor = getLoggedInDoctor(loggedInUser, staff);

  const sortedVisits = [...visits].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const priorityRank: Record<'Urgent' | 'Priority' | 'Normal', number> = {
    Urgent: 0,
    Priority: 1,
    Normal: 2,
  };
  const [activeVisitId, setActiveVisitId] = useState(() =>
    previousPage === 'Patient_Triage_page' && selectedVisitId ? selectedVisitId : ''
  );
  const attendedVisits = sortedVisits
    .filter((v) => {
      if (v.id === activeVisitId) return true;
      const alreadyPrescribed = prescriptions.some((rx) => rx.visitId === v.id);
      if (alreadyPrescribed || v.stage === 'Completed' || !isVisitAttended(v, prescriptions)) {
        return false;
      }
      if (currentRole === 'DOCTOR' && !canDoctorAttendVisit(loggedInUser, staff, v, visits).allowed) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const pDiff = (priorityRank[a.triagePriority] ?? 9) - (priorityRank[b.triagePriority] ?? 9);
      if (pDiff !== 0) return pDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  const visit = activeVisitId ? sortedVisits.find((v) => v.id === activeVisitId) : undefined;
  const patient = patients.find((p) => p.mrn === visit?.patientMrn);
  const doctor = visit
    ? doctors.find((d) => d.id === visit.assignedDoctorId) || loggedInDoctor || doctors[0]
    : loggedInDoctor;

  const attendance = canDoctorAttendVisit(loggedInUser, staff, visit, visits);
  const visitAttended = isVisitAttended(visit, prescriptions);
  const existingRxForVisit = visit ? prescriptions.find((r) => r.visitId === visit.id) : undefined;
  const rxEditableByActor = !existingRxForVisit || canActorEditRecord(loggedInUser, existingRxForVisit);
  const allowed = baseAllowed && Boolean(visit) && visitAttended && attendance.allowed && rxEditableByActor;
  const [showPatientHistory, setShowPatientHistory] = useState(true);

  const patientVisitHistory = patient
    ? sortedVisits.filter((v) => v.patientMrn === patient.mrn)
    : [];
  const patientRxHistory = patient
    ? prescriptions.filter((r) => r.patientMrn === patient.mrn)
    : [];
  const patientLabHistory = patient
    ? labReports.filter((l) => l.patientMrn === patient.mrn)
    : [];
  const patientBillHistory = patient
    ? bills.filter((b) => b.patientMrn === patient.mrn)
    : [];

  const [complaints, setComplaints] = useState('');
  const [clinicalFindings, setClinicalFindings] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [proceduresConducted, setProceduresConducted] = useState('');
  const [surgicalIntervention, setSurgicalIntervention] = useState(false);
  const [advice, setAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [labTestMode, setLabTestMode] = useState<'Grouped' | 'Individual'>('Grouped');
  const [labTestsRequested, setLabTestsRequested] = useState<string[]>([]);

  useEffect(() => {
    setComplaints(visit?.complaints || '');
  }, [visit?.id, visit?.complaints]);

  const [rows, setRows] = useState<PrescriptionMedicineRow[]>([]);

  const addRow = () => {
    const first = drugInventory[0];
    setRows((prev) => [
      ...prev,
      {
        inventoryId: first?.id || '',
        formType: 'Tablet',
        drugName: first?.brandName || first?.genericName || '',
        strength: '',
        durationDays: 5,
        dietPreference: 'After food',
        dosage: { morning: '1', afternoon: '0', evening: '0', night: '1' },
        specialOrders: '',
        totalUnits: 10,
      },
    ]);
  };

  const toggleTest = (name: string) => {
    setLabTestsRequested((prev) =>
      prev.includes(name) ? prev.filter((t) => t !== name) : [...prev, name]
    );
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowed || !visit || !patient) return;
    savePrescription({
      visitId: visit.id,
      patientMrn: patient.mrn,
      doctorId: doctor?.id || 'DOC-01',
      referredBy: doctor?.name || 'Doctor',
      complaints: complaints || visit.complaints,
      clinicalFindings,
      diagnosis,
      notes,
      proceduresConducted,
      surgicalIntervention,
      items: rows,
      labTestsRequested,
      labTestMode,
      advice,
      followUpDate,
    });
    setSelectedVisitId('');
    navigate('E_Prescription_View');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>E-Prescription Generation (Doctor)</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Prefetches Clinic, Doctor, Patient, Vitals & Disease History; lists drugs directly from Inventory.
            </p>
          </div>
          <span className="badge flow-badge-DOCTOR">DOCTOR</span>
        </div>

        {!baseAllowed && (
          <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, marginBottom: 12 }}>
            Only a Doctor can generate or edit prescriptions.
          </div>
        )}

        {baseAllowed && Boolean(visit) && !visitAttended && (
          <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, marginBottom: 12, whiteSpace: 'normal' }}>
            Mark patient as Attended in Triage &amp; Waiting List before generating a prescription.
          </div>
        )}

        {baseAllowed && Boolean(visit) && !attendance.allowed && (
          <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, marginBottom: 12, whiteSpace: 'normal' }}>
            {attendance.reason || 'Only the assigned doctor can attend this visit.'}
          </div>
        )}

        {baseAllowed && attendance.allowed && existingRxForVisit && !rxEditableByActor && (
          <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, marginBottom: 12, whiteSpace: 'normal' }}>
            Read Only: E-Prescription {existingRxForVisit.id} was created by{' '}
            {existingRxForVisit.createdByName || existingRxForVisit.referredBy || 'another doctor'}.
          </div>
        )}

        {/* Prefetched Header Strip */}
        <div className="card" style={{ background: 'var(--bg-muted)', marginBottom: 14, fontSize: 12.5 }}>
          <div className="form-grid">
            <div className="field">
              <label>Select Attended Patient / Active Visit<span className="req">*</span></label>
              <SearchableSelect
                required
                value={activeVisitId}
                onChange={setActiveVisitId}
                placeholder="-- Select Attended Patient --"
                searchPlaceholder="Search attended patient by Name, MRN, Visit ID, or Doctor..."
                options={attendedVisits.map((v) => {
                  const p = patients.find((pt) => pt.mrn === v.patientMrn);
                  const d = staff.find((s) => s.id === v.assignedDoctorId);
                  return {
                    value: v.id,
                    label: `${p?.name || v.patientMrn} (${v.patientMrn}) · ${v.id}`,
                    sublabel: `${formatShortClinicalDate(v.createdAt)} · ${v.triagePriority} · Dr: ${d?.name || v.assignedDoctorId}`,
                    searchText: `${v.id} ${v.patientMrn} ${p?.name || ''} ${p?.phoneNumber || ''} ${d?.name || ''} ${v.triagePriority}`,
                  };
                })}
              />
            </div>
            <div>
              <strong>Clinic & Doctor (Prefetched)</strong>
              <div>{clinic.establishmentName} · {clinic.contactNumber}</div>
              <div>
                {doctor ? `${doctor.name} (${doctor.degree} · Reg: ${doctor.registrationNumber})` : 'Select a patient visit'}
              </div>
            </div>
            <div>
              <strong>Patient & Vitals (Prefetched)</strong>
              {patient && visit ? (
                <>
                  <div>{patient.name} ({patient.age}y / {patient.sex}) · {patient.mrn}</div>
                  <div>
                    Temp {visit.tempF}°F · SpO2 {visit.spo2}% · PR {visit.pr} · BP {visit.bp} · {visit.weightKg}kg / {visit.heightCm}cm
                    {` · BMI ${computeBmi(visit.weightKg, visit.heightCm).bmi} (${computeBmi(visit.weightKg, visit.heightCm).category})`}
                  </div>
                  {visit.attendedAt && (
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      Attended: {formatClinicalDateTime(visit.attendedAt)}
                    </div>
                  )}
                </>
              ) : (
                <div style={{ color: 'var(--text-muted)' }}>Select a patient / active visit to prefetch vitals.</div>
              )}
              {patient?.allergies && (
                <div style={{ marginTop: 4 }}>
                  <span className="badge flow-badge-ALERT">Allergies: {patient.allergies}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {patient && (
          <div className="card" style={{ background: '#ffffff', marginBottom: 14, border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 13.5 }}>
                Patient Clinical History ({patientVisitHistory.length} Visits · {patientRxHistory.length} E-Rx · {patientLabHistory.length} Labs)
              </strong>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowPatientHistory((v) => !v)}
              >
                {showPatientHistory ? 'Hide History' : 'Show Full History'}
              </button>
            </div>
            {showPatientHistory && (
              <div style={{ overflowX: 'auto', marginTop: 10 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Visit Date &amp; Time</th>
                      <th>Attended Doctor</th>
                      <th>Diagnosis &amp; Complaints</th>
                      <th>Medicines &amp; Rx Time</th>
                      <th>Lab Tests &amp; Timings</th>
                      <th>Bill &amp; Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patientVisitHistory.map((hv) => {
                      const hDoc = staff.find((s) => s.id === hv.assignedDoctorId);
                      const hRx = patientRxHistory.filter((r) => r.visitId === hv.id);
                      const hLabs = patientLabHistory.filter(
                        (l) => l.visitId === hv.id || hRx.some((r) => r.id === l.prescriptionId)
                      );
                      const hBills = patientBillHistory.filter((b) =>
                        hRx.some((r) => r.id === b.prescriptionId)
                      );
                      return (
                        <tr key={`doc-hist-${hv.id}`}>
                          <td style={{ fontSize: 12 }}>
                            <strong>{formatClinicalDateTime(hv.createdAt)}</strong>
                            <div style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                              {hv.id} · {hv.triagePriority}
                            </div>
                          </td>
                          <td style={{ fontSize: 12 }}>
                            <strong>{hDoc?.name || hRx[0]?.referredBy || hv.assignedDoctorId || '-'}</strong>
                          </td>
                          <td style={{ fontSize: 12 }}>
                            <strong>{hRx.map((r) => r.diagnosis).filter(Boolean).join(', ') || 'Pending'}</strong>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{hv.complaints || '-'}</div>
                          </td>
                          <td style={{ fontSize: 12 }}>
                            {hRx.length > 0 ? (
                              hRx.map((rx) => (
                                <div key={`drx-${rx.id}`} style={{ marginBottom: 3 }}>
                                  <div>{rx.items.map((it) => `${it.drugName} (${it.totalUnits})`).join(', ') || '-'}</div>
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                    {rx.id} · {formatClinicalDateTime(rx.createdAt)}
                                  </div>
                                </div>
                              ))
                            ) : (
                              <span style={{ color: 'var(--text-muted)' }}>-</span>
                            )}
                          </td>
                          <td style={{ fontSize: 12 }}>
                            {hLabs.length > 0 ? (
                              hLabs.map((lab) => (
                                <div key={`dlab-${lab.id}`} style={{ marginBottom: 3 }}>
                                  <strong>{lab.testName}</strong> ({formatLabStatusLabel(lab.status)})
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                    {lab.sampleCollectedTime ? `Sample: ${formatClinicalDateTime(lab.sampleCollectedTime)}` : 'Sample: Pending'}
                                    {lab.reportedTime ? ` · Done: ${formatClinicalDateTime(lab.reportedTime)}` : ''}
                                  </div>
                                </div>
                              ))
                            ) : (
                              <span style={{ color: 'var(--text-muted)' }}>No labs</span>
                            )}
                          </td>
                          <td style={{ fontSize: 12 }}>
                            {hBills.length > 0 ? (
                              hBills.map((b) => (
                                <div key={`dbill-${b.saleId}`}>
                                  <span className="badge flow-badge-DOCTOR">Paid ₹{b.totalAmount.toFixed(2)}</span>
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                                    {formatClinicalDateTime(b.createdAt)}
                                  </div>
                                </div>
                              ))
                            ) : hRx.length > 0 ? (
                              <span className="badge flow-badge-ALERT">Unpaid</span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)' }}>-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {patientVisitHistory.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                          No visit history recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {patient?.allergies &&
          rows.some((r) =>
            patient.allergies
              .toLowerCase()
              .split(',')
              .map((a) => a.trim())
              .some((a) => a && r.drugName.toLowerCase().includes(a))
          ) && (
            <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, marginBottom: 12, whiteSpace: 'normal' }}>
              Allergy Warning: One or more prescribed drugs match recorded patient allergies ({patient.allergies})!
            </div>
          )}

        <form onSubmit={handleGenerate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid" style={{ alignItems: 'end' }}>
            <div className="field">
              <label>Chief Complaints</label>
              <input disabled={!allowed} value={complaints} onChange={(e) => setComplaints(e.target.value)} />
            </div>
            <div className="field">
              <label>Clinical Findings</label>
              <input disabled={!allowed} value={clinicalFindings} onChange={(e) => setClinicalFindings(e.target.value)} />
            </div>
            <div className="field">
              <label>Diagnosis<span className="req">*</span></label>
              <input required disabled={!allowed} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="Primary diagnosis" />
            </div>
            <div className="field">
              <label>Procedures / Surgical</label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input disabled={!allowed} value={proceduresConducted} onChange={(e) => setProceduresConducted(e.target.value)} placeholder="None / procedure" />
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', fontSize: 12 }}>
                  <input
                    type="checkbox"
                    disabled={!allowed}
                    checked={surgicalIntervention}
                    onChange={(e) => setSurgicalIntervention(e.target.checked)}
                  />
                  Surgical?
                </label>
              </div>
            </div>
          </div>

          {/* Rx Rows from Inventory */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 14 }}>Medicines (Lists from Inventory)</strong>
              <button type="button" disabled={!allowed} className="btn btn-sm flow-badge-FORMS" onClick={addRow}>
                <Plus size={13} /> Add Medicine Row
              </button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Medicine / Drug</th>
                    <th>Form & Strength</th>
                    <th>Days & Units</th>
                    <th>Diet Preference</th>
                    <th>Dosage (M-A-E-N)</th>
                    <th>Special Orders</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => {
                    const matchedInv = row.inventoryId ? drugInventory.find((i) => i.id === row.inventoryId) : undefined;
                    const isOutOfInventory = !row.inventoryId && Boolean(row.drugName);
                    const isZeroStock = Boolean(matchedInv && matchedInv.stockQuantity <= 0);
                    const isLowStock = Boolean(matchedInv && matchedInv.stockQuantity > 0 && matchedInv.stockQuantity < row.totalUnits);
                    const rowControlStyle: React.CSSProperties = {
                      height: 34,
                      boxSizing: 'border-box',
                      fontSize: 13,
                    };
                    return (
                    <tr key={idx}>
                      <td style={{ minWidth: 250, verticalAlign: 'top' }}>
                        <SearchableSelect
                          disabled={!allowed}
                          fixedDropdown
                          compact
                          value={row.inventoryId}
                          customDisplayValue={!row.inventoryId && row.drugName ? row.drugName : undefined}
                          onChange={(invId) => {
                            const inv = drugInventory.find((i) => i.id === invId);
                            setRows((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? {
                                      ...r,
                                      inventoryId: invId,
                                      drugName: inv ? inv.brandName || inv.genericName : '',
                                    }
                                  : r
                              )
                            );
                          }}
                          options={drugInventory.map((inv) => ({
                            value: inv.id,
                            label: `${inv.brandName} (${inv.genericName})`,
                            sublabel: `Stock: ${inv.stockQuantity} ${inv.units}`,
                            searchText: `${inv.brandName} ${inv.genericName} ${inv.category}`,
                          }))}
                          placeholder="-- Search & Select Drug --"
                          searchPlaceholder="Search inventory or type new drug..."
                          allowCustom
                          customOptionLabel={(q) => `+ Use "${q}" (Out of Stock)`}
                          onCustomSelect={(customName) => {
                            setRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, inventoryId: '', drugName: customName } : r
                              )
                            );
                          }}
                        />
                        {isOutOfInventory && (
                          <div style={{ fontSize: 11, color: '#dc2626', fontWeight: 600, marginTop: 4 }}>
                            ⚠ Out of stock / Not in inventory
                          </div>
                        )}
                        {isZeroStock && (
                          <div style={{ fontSize: 11, color: '#dc2626', fontWeight: 600, marginTop: 4 }}>
                            ⚠ Out of stock (Available: 0)
                          </div>
                        )}
                        {isLowStock && (
                          <div style={{ fontSize: 11, color: '#b45309', fontWeight: 600, marginTop: 4 }}>
                            ⚠ Low stock (Available: {matchedInv?.stockQuantity})
                          </div>
                        )}
                      </td>
                      <td style={{ verticalAlign: 'top' }}>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <select
                            style={rowControlStyle}
                            disabled={!allowed}
                            value={row.formType}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, formType: e.target.value as PrescriptionMedicineRow['formType'] } : r))
                              )
                            }
                          >
                            {['Tablet', 'Syrup', 'Capsule', 'Inhaler', 'Injection', 'Drops', 'Ointment'].map((f) => (
                              <option key={f} value={f}>{f}</option>
                            ))}
                          </select>
                          <input
                            style={{ ...rowControlStyle, width: 80 }}
                            disabled={!allowed}
                            placeholder="500mg"
                            value={row.strength}
                            onChange={(e) =>
                              setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, strength: e.target.value } : r)))
                            }
                          />
                        </div>
                      </td>
                      <td style={{ verticalAlign: 'top' }}>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <input
                            type="number"
                            min={1}
                            style={{ ...rowControlStyle, width: 58 }}
                            disabled={!allowed}
                            value={row.durationDays}
                            onChange={(e) =>
                              setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, durationDays: Number(e.target.value) } : r)))
                            }
                          />
                          <input
                            type="number"
                            min={1}
                            style={{ ...rowControlStyle, width: 62 }}
                            disabled={!allowed}
                            title="Total billable units"
                            value={row.totalUnits}
                            onChange={(e) =>
                              setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, totalUnits: Number(e.target.value) } : r)))
                            }
                          />
                        </div>
                      </td>
                      <td style={{ verticalAlign: 'top' }}>
                        <select
                          style={rowControlStyle}
                          disabled={!allowed}
                          value={row.dietPreference}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, dietPreference: e.target.value as 'Before food' | 'After food' } : r
                              )
                            )
                          }
                        >
                          <option value="After food">After food</option>
                          <option value="Before food">Before food</option>
                        </select>
                      </td>
                      <td style={{ verticalAlign: 'top' }}>
                        <div style={{ display: 'flex', gap: 3 }}>
                          {(['morning', 'afternoon', 'evening', 'night'] as const).map((slot) => (
                            <input
                              key={slot}
                              disabled={!allowed}
                              style={{ ...rowControlStyle, width: 38, textAlign: 'center' }}
                              value={row.dosage[slot]}
                              onChange={(e) =>
                                setRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, dosage: { ...r.dosage, [slot]: e.target.value } } : r
                                  )
                                )
                              }
                            />
                          ))}
                        </div>
                      </td>
                      <td style={{ verticalAlign: 'top' }}>
                        <input
                          style={{ ...rowControlStyle, width: '100%', minWidth: 160 }}
                          disabled={!allowed}
                          value={row.specialOrders}
                          placeholder="e.g. 6th hourly / allergies"
                          onChange={(e) =>
                            setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, specialOrders: e.target.value } : r)))
                          }
                        />
                      </td>
                      <td style={{ verticalAlign: 'top' }}>
                        <button
                          type="button"
                          disabled={!allowed || rows.length <= 1}
                          className="btn btn-sm"
                          style={{ height: 34 }}
                          onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Lab Test Request Branch (Page 3 Diamond) */}
          <div className="card" style={{ background: 'var(--bg-muted)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 13.5 }}>Lab Test Requests (Triggers Notification to Lab Technician)</strong>
              <select
                disabled={!allowed}
                value={labTestMode}
                onChange={(e) => setLabTestMode(e.target.value as 'Grouped' | 'Individual')}
              >
                <option value="Grouped">Grouped Tests</option>
                <option value="Individual">Individual Tests</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {labCatalog.map((t) => {
                const checked = labTestsRequested.includes(t.name);
                return (
                  <button
                    type="button"
                    key={t.id}
                    disabled={!allowed}
                    className={`pill-btn ${checked ? 'active' : ''}`}
                    onClick={() => toggleTest(t.name)}
                  >
                    {t.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label>Advice Given</label>
              <input disabled={!allowed} value={advice} onChange={(e) => setAdvice(e.target.value)} />
            </div>
            <div className="field">
              <label>Follow Up Date</label>
              <input type="date" disabled={!allowed} value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} />
            </div>
            <div className="field">
              <label>Internal Notes</label>
              <input disabled={!allowed} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" disabled={!allowed} className="btn btn-primary">
              <FileText size={15} /> Generate E-Prescription & Route Visit
            </button>
            <button type="button" className="btn" onClick={() => navigate('E_Prescription_View')}>
              <Eye size={15} /> View Saved E-Prescriptions
            </button>
          </div>
          <div className="req-note">Fields marked with <span className="req">*</span> are required.</div>
        </form>
      </div>
    </div>
  );
};

export const EPrescriptionViewPage: React.FC = () => {
  const {
    loggedInUser,
    currentRole,
    clinic,
    prescriptions,
    patients,
    visits,
    staff,
    bills,
    globalSearch,
    previousPage,
    selectedPrescriptionId,
    setSelectedPrescriptionId,
    deletePrescription,
    navigate,
  } = useEopd();

  const [previewId, setPreviewId] = useState<string | null>(selectedPrescriptionId || null);
  const [returnToPage] = useState<PageId | null>(() =>
    selectedPrescriptionId && previousPage && previousPage !== 'E_Prescription_View'
      ? previousPage
      : null
  );
  const canGen = canCreate(currentRole, 'e_prescription');
  const canDel = canDelete(currentRole, 'e_prescription');
  const confirm = useConfirm();

  const q = globalSearch.trim().toLowerCase();
  const filtered = prescriptions.filter((p) => {
    if (!q) return true;
    const pt = patients.find((x) => x.mrn === p.patientMrn);
    return `${p.id} ${p.patientMrn} ${pt?.name || ''} ${p.diagnosis} ${p.referredBy}`.toLowerCase().includes(q);
  });

  const rx = previewId ? prescriptions.find((p) => p.id === previewId) || null : null;
  const patient = patients.find((p) => p.mrn === rx?.patientMrn);
  const visit = visits.find((v) => v.id === rx?.visitId);
  const doctor = staff.find((s) => s.id === rx?.doctorId);

  const handleClosePreview = () => {
    setPreviewId(null);
    setSelectedPrescriptionId('');
    if (returnToPage) {
      navigate(returnToPage);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card no-print">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>E-Prescriptions</h2>
          </div>
          {canGen && (
            <button className="btn btn-sm btn-primary" onClick={() => navigate('E_Prescription_Generation')}>
              <Plus size={14} /> Generate E-Prescription
            </button>
          )}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Rx ID &amp; Date</th>
                <th>Patient &amp; MRN</th>
                <th>Diagnosis</th>
                <th>Doctor</th>
                <th>Medicines / Lab</th>
                <th>Bill Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const pt = patients.find((x) => x.mrn === p.patientMrn);
                const doc = staff.find((s) => s.id === p.doctorId);
                const paidBill = bills.find((b) => b.prescriptionId === p.id);
                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{p.id}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {new Date(p.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{pt?.name || p.patientMrn}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{p.patientMrn}</div>
                    </td>
                    <td>
                      <div>{p.diagnosis || '-'}</div>
                      {p.surgicalIntervention && (
                        <span className="badge flow-badge-ALERT" style={{ marginTop: 2 }}>Surgical</span>
                      )}
                    </td>
                    <td>{doc?.name || p.referredBy || '-'}</td>
                    <td style={{ fontSize: 12 }}>
                      <div>{p.items.length} Medicine(s)</div>
                      {p.labTestsRequested.length > 0 && (
                        <div style={{ color: 'var(--text-muted)' }}>Lab: {p.labTestsRequested.join(', ')}</div>
                      )}
                    </td>
                    <td>
                      {paidBill ? (
                        <div>
                          <span className="badge flow-badge-DOCTOR">Paid</span>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                            ₹{paidBill.totalAmount.toFixed(2)} ({paidBill.paymentMode})
                          </div>
                        </div>
                      ) : (
                        <span className="badge flow-badge-ALERT">Unpaid</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-sm"
                          onClick={() => {
                            setSelectedPrescriptionId(p.id);
                            setPreviewId(p.id);
                          }}
                        >
                          <Eye size={12} /> View / Print
                        </button>
                        {canDel && canActorEditRecord(loggedInUser, p) && (
                          <button
                            className="btn btn-sm btn-danger"
                            onClick={async () => {
                              const ok = await confirm({
                                title: 'Delete E-Prescription',
                                message: `Delete E-Prescription ${p.id} for ${pt?.name || p.patientMrn}?`,
                                confirmLabel: 'Delete E-Rx',
                                variant: 'danger',
                              });
                              if (!ok) return;
                              deletePrescription(p.id);
                              if (previewId === p.id) setPreviewId(null);
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No E-Prescriptions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CenterModal
        open={Boolean(rx)}
        printable
        maxWidth={880}
        title={rx ? `E-Prescription · ${rx.id}` : 'E-Prescription'}
        badge={
          rx?.surgicalIntervention ? (
            <span className="badge flow-badge-ALERT">SURGICAL INTERVENTION</span>
          ) : undefined
        }
        onClose={handleClosePreview}
      >
        {rx && (
          <>
            <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              <button className="btn btn-sm btn-primary" onClick={() => window.print()}>
                <Printer size={14} /> Print E-Prescription
              </button>
              {canCreate(currentRole, 'billing') && (
                <button
                  className="btn btn-sm flow-badge-PHARMACIST"
                  onClick={() => {
                    setPreviewId(null);
                    navigate('Billing_Page');
                  }}
                >
                  Send to Pharmacy Billing →
                </button>
              )}
              <button
                className="btn btn-sm"
                onClick={handleClosePreview}
              >
                Close
              </button>
            </div>

            <div className="print-sheet">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: 12, marginBottom: 14 }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, color: '#0369a1' }}>{doctor?.name}</div>
            <div style={{ fontSize: 12 }}>{doctor?.degree} | Reg. No: {doctor?.registrationNumber}</div>
            <div style={{ fontSize: 12 }}>Mob: {doctor?.phoneNumber}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 800, fontSize: 16, color: '#0f766e' }}>{clinic.establishmentName}</div>
            <div style={{ fontSize: 12 }}>{clinic.address}</div>
            <div style={{ fontSize: 12 }}>Ph: {clinic.contactNumber} | {doctor?.clinicTimings}</div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <Barcode value={rx.id} />
          <div style={{ fontSize: 12.5 }}>
            <strong>Date:</strong> {new Date(rx.createdAt).toLocaleString()}
          </div>
        </div>

        <div style={{ fontSize: 13, lineHeight: 1.6, marginBottom: 12 }}>
          <div>
            <strong>MRN: {patient?.mrn} — {patient?.name}</strong> ({patient?.sex} / {patient?.age} Y)
          </div>
          <div>Address: {patient?.address}</div>
          <div>
            Weight: {visit?.weightKg} kg, Height: {visit?.heightCm} cm
            {visit ? `, BMI: ${computeBmi(visit.weightKg, visit.heightCm).bmi} kg/m² (${computeBmi(visit.weightKg, visit.heightCm).category})` : ''},
            Temp: {visit?.tempF}°F, PR: {visit?.pr}, BP: {visit?.bp} mmHg, SpO2: {visit?.spo2}%
          </div>
          {patient?.allergies && (
            <div>
              <strong>Known Drug Allergies:</strong> <span style={{ color: '#dc2626', fontWeight: 700 }}>{patient.allergies}</span>
            </div>
          )}
          <div>
            <strong>Known Disease & Medication History:</strong>{' '}
            {patient?.diseaseHistory
              .filter((d) => d.active)
              .map((d) => `${d.disease} (${d.medications})`)
              .join('; ') || 'None'}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, borderTop: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', padding: '8px 0', marginBottom: 12, fontSize: 13 }}>
          <div>
            <strong>Chief Complaints:</strong> {rx.complaints}
          </div>
          <div>
            <strong>Clinical Findings:</strong> {rx.clinicalFindings || '-'}
          </div>
          <div>
            <strong>Diagnosis:</strong> {rx.diagnosis}
          </div>
          <div>
            <strong>Procedures:</strong> {rx.proceduresConducted}
          </div>
        </div>

        <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 6 }}>℞ Prescription</div>
        <table className="data-table" style={{ marginBottom: 14 }}>
          <thead>
            <tr>
              <th>Type & Medicine</th>
              <th>Strength</th>
              <th>Duration</th>
              <th>Food</th>
              <th>M - A - E - N</th>
              <th>Special Orders</th>
            </tr>
          </thead>
          <tbody>
            {rx.items.map((item, i) => (
              <tr key={i}>
                <td>
                  <strong>{item.formType}</strong> {item.drugName.toUpperCase()}
                </td>
                <td>{item.strength}</td>
                <td>{item.durationDays} days</td>
                <td>{item.dietPreference}</td>
                <td style={{ fontFamily: 'monospace' }}>
                  {item.dosage.morning}-{item.dosage.afternoon}-{item.dosage.evening}-{item.dosage.night}
                </td>
                <td>{item.specialOrders || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ fontSize: 13, lineHeight: 1.6, marginBottom: 24 }}>
          <div>
            <strong>Investigations (Lab Tests):</strong>{' '}
            {rx.labTestsRequested.length > 0 ? `${rx.labTestsRequested.join(', ')} (${rx.labTestMode})` : 'None'}
          </div>
          <div><strong>Advice Given:</strong> {rx.advice}</div>
          <div><strong>Follow Up:</strong> {rx.followUpDate || 'As advised'}</div>
        </div>

        <div style={{ textAlign: 'right', paddingTop: 18 }}>
          <div style={{ fontStyle: 'italic', fontSize: 14 }}>Signature</div>
          <strong>{doctor?.name}</strong>
          <div style={{ fontSize: 12 }}>{doctor?.degree}</div>
        </div>
      </div>
          </>
        )}
      </CenterModal>
    </div>
  );
};
