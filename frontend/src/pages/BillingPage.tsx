import React, { useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Printer, Search, Trash2 } from '../components/Icons';
import { CenterModal } from '../components/CenterModal';
import { useEopd } from '../context/EopdContext';
import { canCreate } from '../data/rbac';
import { calcIndianGstLine } from '../utils/clinical';
import { BillLineItem, EPrescription } from '../types/eopd';

type BillingTab = 'ALL' | 'UPCOMING' | 'COMPLETED';

export const BillingPage: React.FC = () => {
  const {
    currentRole,
    clinic,
    prescriptions,
    patients,
    inventory,
    bills,
    globalSearch,
    selectedPrescriptionId,
    setSelectedPrescriptionId,
    finalizeBill,
  } = useEopd();

  const allowed = canCreate(currentRole, 'billing');

  const [activeTab, setActiveTab] = useState<BillingTab>('UPCOMING');
  const [billSearch, setBillSearch] = useState('');
  const [billModalRxId, setBillModalRxId] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI'>('UPI');
  const [previousBalance, setPreviousBalance] = useState(0);
  const DEFAULT_LAB_TEST_FEE = 250;
  const [editLabRemoval, setEditLabRemoval] = useState(false);
  const [removedLabTests, setRemovedLabTests] = useState<string[]>([]);
  const [lastBillId, setLastBillId] = useState('');
  const [invoiceSaleId, setInvoiceSaleId] = useState<string | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const q = (billSearch || globalSearch).trim().toLowerCase();

  // If navigated from E-Prescription View / Lab page with an unpaid selectedPrescriptionId, open its centered Bill modal
  useEffect(() => {
    if (selectedPrescriptionId) {
      const target = prescriptions.find((p) => p.id === selectedPrescriptionId);
      const alreadyPaid = bills.some((b) => b.prescriptionId === selectedPrescriptionId);
      if (target && !alreadyPaid) {
        setActiveTab('UPCOMING');
        setEditLabRemoval(false);
        setRemovedLabTests([]);
        setBillModalRxId(target.id);
      }
      setSelectedPrescriptionId('');
    }
  }, [selectedPrescriptionId, prescriptions, bills, setSelectedPrescriptionId]);

  const sortedRx = [...prescriptions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const allRx = sortedRx.filter((p) => {
    if (!q) return true;
    const pt = patients.find((x) => x.mrn === p.patientMrn);
    const paidBill = bills.find((b) => b.prescriptionId === p.id);
    return `${p.id} ${p.patientMrn} ${pt?.name || ''} ${p.diagnosis} ${p.referredBy} ${paidBill?.saleId || ''}`
      .toLowerCase()
      .includes(q);
  });

  const nonRxBills = bills.filter((b) => {
    if (b.prescriptionId) return false;
    if (!q) return true;
    return `${b.saleId} ${b.billType} ${b.patientName || ''} ${b.patientMrn || ''}`
      .toLowerCase()
      .includes(q);
  });

  const allRecordsCount = allRx.length + nonRxBills.length;

  const upcomingRx = sortedRx.filter((p) => {
    const paid = bills.some((b) => b.prescriptionId === p.id);
    if (paid) return false;
    if (!q) return true;
    const pt = patients.find((x) => x.mrn === p.patientMrn);
    return `${p.id} ${p.patientMrn} ${pt?.name || ''} ${p.diagnosis} ${p.referredBy}`.toLowerCase().includes(q);
  });

  const completedBills = bills.filter((b) => {
    if (!q) return true;
    return `${b.saleId} ${b.billType} ${b.patientName || ''} ${b.patientMrn || ''} ${b.prescriptionId || ''}`
      .toLowerCase()
      .includes(q);
  });

  const modalRx: EPrescription | null = billModalRxId
    ? prescriptions.find((p) => p.id === billModalRxId) || null
    : null;
  const modalPatient = modalRx ? patients.find((p) => p.mrn === modalRx.patientMrn) : undefined;
  const modalPaidBill = modalRx ? bills.find((b) => b.prescriptionId === modalRx.id) : undefined;

  // Build read-only medicine lines strictly from Doctor's E-Prescription for this patient
  const modalMedicineLines: BillLineItem[] = modalRx
    ? modalRx.items.map((item) => {
        const inv =
          inventory.find((i) => i.id === item.inventoryId) ||
          inventory.find(
            (i) =>
              i.genericName.toLowerCase().includes(item.drugName.toLowerCase()) ||
              i.brandName.toLowerCase().includes(item.drugName.toLowerCase())
          );
        const count = item.totalUnits || 1;
        const calc = calcIndianGstLine(inv?.perUnitPrice ?? 0, inv?.mrp ?? 0, count, 0, inv?.gstPercent ?? 0);
        return {
          inventoryId: inv?.id || item.inventoryId,
          batchNo: inv?.batchNo || '-',
          expiryDate: inv?.expiryDate,
          hsnCode: inv?.hsnCode,
          scheduleType: inv?.scheduleType,
          productName: inv?.genericName || item.drugName,
          brandName: inv?.brandName || item.drugName,
          category: inv?.category || 'Drugs',
          units: inv?.units || item.formType,
          perUnitPrice: calc.effectiveUnitPrice,
          prescribedCount: count,
          billableCount: count,
          mrp: inv?.mrp ?? 0,
          discount: 0,
          gstPercent: inv?.gstPercent ?? 0,
          taxableAmount: calc.taxableAmount,
          cgstAmount: calc.cgstAmount,
          sgstAmount: calc.sgstAmount,
          amount: calc.amount,
        };
      })
    : [];

  // Build read-only Lab Test lines below medicines strictly from Doctor's ordered lab tests (minus any declined by patient)
  const orderedLabTests = modalRx?.labTestsRequested || [];
  const modalLabLines: BillLineItem[] = modalRx
    ? orderedLabTests
        .filter((testName) => !removedLabTests.includes(testName))
        .map((testName) => {
        const fee = DEFAULT_LAB_TEST_FEE;
        const calc = calcIndianGstLine(fee, fee, 1, 0, 0);
        return {
          inventoryId: `LAB-FEE-${testName}`,
          batchNo: 'LAB-FEE',
          hsnCode: '999316',
          productName: `Lab Test (${modalRx.labTestMode})`,
          brandName: testName,
          category: 'Lab Test',
          units: 'Test',
          perUnitPrice: calc.effectiveUnitPrice,
          prescribedCount: 1,
          billableCount: 1,
          mrp: fee,
          discount: 0,
          gstPercent: 0,
          taxableAmount: calc.taxableAmount,
          cgstAmount: calc.cgstAmount,
          sgstAmount: calc.sgstAmount,
          amount: calc.amount,
        };
      })
    : [];

  const allModalLines = [...modalMedicineLines, ...modalLabLines];
  const modalMedTotal = Number(modalMedicineLines.reduce((s, l) => s + l.amount, 0).toFixed(2));
  const modalLabTotal = Number(modalLabLines.reduce((s, l) => s + l.amount, 0).toFixed(2));
  const modalGrandTotal = Number((modalMedTotal + modalLabTotal + previousBalance).toFixed(2));
  const modalHasExpired = modalMedicineLines.some((l) => Boolean(l.expiryDate && l.expiryDate < todayStr));

  const openBillModal = (rx: EPrescription) => {
    setPreviousBalance(0);
    setPaymentMode('UPI');
    setEditLabRemoval(false);
    setRemovedLabTests([]);
    setBillModalRxId(rx.id);
  };

  const handleConfirmPrescriptionBill = () => {
    if (!allowed || !modalRx || modalPaidBill || allModalLines.length === 0 || modalHasExpired) return;
    const bill = finalizeBill(
      'E-Prescription',
      allModalLines,
      previousBalance,
      paymentMode,
      modalRx.id,
      modalPatient?.mrn || modalRx.patientMrn,
      modalPatient?.name || modalRx.patientMrn,
      removedLabTests
    );
    setLastBillId(bill.saleId);
    setBillModalRxId(null);
    setInvoiceSaleId(bill.saleId);
  };

  const activeInvoice = invoiceSaleId ? bills.find((b) => b.saleId === invoiceSaleId) || null : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header + Search + Tabs (Upcoming Records / Completed Records) + Manage Stock */}
      <div className="card no-print">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Pharmacy &amp; Billing</h2>
         
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 12 }}>
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 380 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            <input
              value={billSearch}
              onChange={(e) => setBillSearch(e.target.value)}
              placeholder="Search Patient Name, MRN, Rx ID, or Sale ID..."
              style={{ width: '100%', padding: '7px 10px 7px 30px', borderRadius: 6, border: '1px solid var(--border-strong)', fontSize: 13 }}
            />
          </div>

          <div className="filter-pills" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`pill-btn ${activeTab === 'ALL' ? 'active' : ''}`}
              onClick={() => setActiveTab('ALL')}
            >
              All Records ({allRecordsCount})
            </button>
            <button
              type="button"
              className={`pill-btn ${activeTab === 'UPCOMING' ? 'active' : ''}`}
              onClick={() => setActiveTab('UPCOMING')}
            >
              Upcoming Records ({upcomingRx.length})
            </button>
            <button
              type="button"
              className={`pill-btn ${activeTab === 'COMPLETED' ? 'active' : ''}`}
              onClick={() => setActiveTab('COMPLETED')}
            >
              Completed Records ({completedBills.length})
            </button>
          </div>
        </div>
      </div>

      {!allowed && (
        <div className="badge flow-badge-ALERT no-print" style={{ padding: '8px 12px', borderRadius: 8 }}>
          Role {currentRole} cannot finalize bills. Switch to PHARMACIST to dispense &amp; collect payment.
        </div>
      )}

      {lastBillId && (
        <div className="badge flow-badge-DOCTOR no-print" style={{ padding: '8px 12px', borderRadius: 8 }}>
          Bill {lastBillId} marked Paid ({paymentMode}) and moved to Completed Records.
        </div>
      )}

      {/* TAB 0: ALL RECORDS (Paid & Unpaid Prescriptions + Bills) */}
      {activeTab === 'ALL' && (
        <div className="card no-print">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <strong>All Records ({allRecordsCount})</strong>
            <span className="badge">Paid &amp; Unpaid</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Patient Name &amp; MRN</th>
                  <th>Rx / Sale ID &amp; Date</th>
                  <th>Doctor &amp; Diagnosis</th>
                  <th>Medicines &amp; Lab Tests</th>
                  <th>Bill Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {allRx.map((p) => {
                  const pt = patients.find((x) => x.mrn === p.patientMrn);
                  const paidBill = bills.find((b) => b.prescriptionId === p.id);
                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{pt?.name || p.patientMrn}</div>
                        <div style={{ fontSize: 11.5, fontFamily: 'monospace', color: 'var(--text-muted)' }}>{p.patientMrn}</div>
                      </td>
                      <td>
                        <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{p.id}</div>
                        {paidBill && (
                          <div style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                            {paidBill.saleId}
                          </div>
                        )}
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {new Date(p.createdAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td>
                        <div>{p.referredBy || '-'}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{p.diagnosis || '-'}</div>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div>{p.items.map((it) => `${it.drugName} × ${it.totalUnits}`).join(', ') || '-'}</div>
                        {p.labTestsRequested.length > 0 && (
                          <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>
                            Labs: {p.labTestsRequested.join(', ')}
                          </div>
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
                          <div>
                            <span className="badge flow-badge-ALERT">Unpaid</span>
                            {p.labTestsRequested.length > 0 && (
                              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                                Lab locked until paid
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        {paidBill ? (
                          <button type="button" className="btn btn-sm" onClick={() => setInvoiceSaleId(paidBill.saleId)}>
                            View Invoice
                          </button>
                        ) : (
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => openBillModal(p)}>
                            Bill Now →
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {nonRxBills.map((b) => (
                  <tr key={b.saleId}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{b.patientName || 'Walk-in'}</div>
                      <div style={{ fontSize: 11.5, fontFamily: 'monospace', color: 'var(--text-muted)' }}>{b.patientMrn || '-'}</div>
                    </td>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{b.saleId}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {new Date(b.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td>
                      <span className="badge flow-badge-PHARMACIST">{b.billType}</span>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {b.items.map((i) => `${i.brandName} × ${i.billableCount}`).join(', ')}
                    </td>
                    <td>
                      <span className="badge flow-badge-DOCTOR">Paid</span>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        ₹{b.totalAmount.toFixed(2)} ({b.paymentMode})
                      </div>
                    </td>
                    <td>
                      <button type="button" className="btn btn-sm" onClick={() => setInvoiceSaleId(b.saleId)}>
                        View Invoice
                      </button>
                    </td>
                  </tr>
                ))}
                {allRecordsCount === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      No records match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 1: UPCOMING RECORDS (Unpaid / Incomplete Prescriptions Only) */}
      {activeTab === 'UPCOMING' && (
        <div className="card no-print">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <strong>Upcoming Records — Pending Payment ({upcomingRx.length})</strong>
            <span className="badge flow-badge-ALERT">Unpaid</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Patient Name &amp; MRN</th>
                  <th>Rx ID &amp; Date</th>
                  <th>Doctor &amp; Diagnosis</th>
                  <th>Medicines &amp; Lab Tests</th>
                  <th>Bill Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {upcomingRx.map((p) => {
                  const pt = patients.find((x) => x.mrn === p.patientMrn);
                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{pt?.name || p.patientMrn}</div>
                        <div style={{ fontSize: 11.5, fontFamily: 'monospace', color: 'var(--text-muted)' }}>{p.patientMrn}</div>
                      </td>
                      <td>
                        <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{p.id}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {new Date(p.createdAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td>
                        <div>{p.referredBy || '-'}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{p.diagnosis || '-'}</div>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div>{p.items.map((it) => `${it.drugName} × ${it.totalUnits}`).join(', ') || '-'}</div>
                        {p.labTestsRequested.length > 0 && (
                          <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>
                            Labs: {p.labTestsRequested.join(', ')}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="badge flow-badge-ALERT">Unpaid</span>
                        {p.labTestsRequested.length > 0 && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                            Lab locked until paid
                          </div>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => openBillModal(p)}
                        >
                          Bill Now →
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {upcomingRx.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      No upcoming unpaid prescriptions.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: COMPLETED RECORDS (Paid Bills Only) */}
      {activeTab === 'COMPLETED' && (
        <div className="card no-print">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong>Completed Records — Paid Bills ({completedBills.length})</strong>
            <span className="badge flow-badge-DOCTOR">Paid</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sale ID &amp; Date</th>
                  <th>Patient &amp; MRN</th>
                  <th>Type / Rx Ref</th>
                  <th>Items (Medicines &amp; Labs)</th>
                  <th>Payment</th>
                  <th>Bill Status</th>
                  <th>Total</th>
                  <th>Invoice</th>
                </tr>
              </thead>
              <tbody>
                {completedBills.map((b) => (
                  <tr key={b.saleId}>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{b.saleId}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {new Date(b.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{b.patientName || 'Walk-in'}</div>
                      <div style={{ fontSize: 11.5, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                        {b.patientMrn || '-'}
                      </div>
                    </td>
                    <td>
                      <span className="badge flow-badge-PHARMACIST">{b.billType}</span>
                      {b.prescriptionId && (
                        <div style={{ fontSize: 11.5, fontFamily: 'monospace', color: 'var(--text-muted)', marginTop: 2 }}>
                          {b.prescriptionId}
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {b.items.map((i) => `${i.brandName} × ${i.billableCount}`).join(', ')}
                    </td>
                    <td>{b.paymentMode}</td>
                    <td>
                      <span className="badge flow-badge-DOCTOR">Paid</span>
                    </td>
                    <td style={{ fontWeight: 700 }}>₹{b.totalAmount.toFixed(2)}</td>
                    <td>
                      <button type="button" className="btn btn-sm" onClick={() => setInvoiceSaleId(b.saleId)}>
                        View Invoice
                      </button>
                    </td>
                  </tr>
                ))}
                {completedBills.length === 0 && (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      No completed paid records match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CENTERED PRESCRIPTION BILL MODAL (Read-Only Doctor Medicines + Lab Fees + Paid/Unpaid) */}
      <CenterModal
        open={Boolean(modalRx)}
        maxWidth={880}
        title={modalRx ? `Prescription Bill · ${modalRx.id}` : 'Prescription Bill'}
        badge={
          modalRx ? (
            <span className={`badge ${modalPaidBill ? 'flow-badge-DOCTOR' : 'flow-badge-ALERT'}`}>
              {modalPaidBill ? 'Paid' : 'Unpaid'}
            </span>
          ) : undefined
        }
        onClose={() => setBillModalRxId(null)}
      >
        {modalRx && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Patient & Doctor Summary Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8 }}>
              <div style={{ background: 'var(--bg-muted)', padding: '8px 10px', borderRadius: 8, fontSize: 12.5 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Patient</div>
                <strong>{modalPatient?.name || modalRx.patientMrn}</strong>
                <div style={{ fontFamily: 'monospace', fontSize: 11.5 }}>{modalRx.patientMrn}</div>
              </div>
              <div style={{ background: 'var(--bg-muted)', padding: '8px 10px', borderRadius: 8, fontSize: 12.5 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Attended Doctor</div>
                <strong>{modalRx.referredBy || '-'}</strong>
                <div style={{ fontSize: 11.5 }}>{modalRx.diagnosis || '-'}</div>
              </div>
              <div style={{ background: 'var(--bg-muted)', padding: '8px 10px', borderRadius: 8, fontSize: 12.5 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Bill Status</div>
                <strong>{modalPaidBill ? `Paid (${modalPaidBill.saleId})` : 'Unpaid'}</strong>
                <div style={{ fontSize: 11.5 }}>{new Date(modalRx.createdAt).toLocaleDateString()}</div>
              </div>
            </div>

            {modalPatient?.allergies && (
              <div className="badge flow-badge-ALERT" style={{ padding: '8px 10px', whiteSpace: 'normal' }}>
                Allergy Alert ({modalPatient.name}): {modalPatient.allergies}
              </div>
            )}

            {modalHasExpired && (
              <div className="badge flow-badge-ALERT" style={{ padding: '8px 10px', whiteSpace: 'normal' }}>
                Expired Batch Blocked: One or more medicines in inventory have passed expiry date.
              </div>
            )}

            {/* Read-Only Doctor Prescription Notice */}
            <div className="badge flow-badge-PHARMACIST" style={{ padding: '7px 10px', whiteSpace: 'normal' }}>
              Doctor-Prescribed Items Only (Read-Only): Pharmacist cannot add, edit, or delete medicines or lab tests ordered for {modalPatient?.name || modalRx.patientMrn}.
            </div>

            {/* 1. Doctor Prescribed Medicines (Read-Only for Pharmacist) */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <strong style={{ fontSize: 14 }}>1. Prescribed Medicines (Read-Only from Doctor)</strong>
                <span className="badge">Subtotal: ₹{modalMedTotal.toFixed(2)}</span>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Medicine &amp; Rx Schedule</th>
                      <th>Code (HSN / Batch)</th>
                      <th>Qty</th>
                      <th>MRP / Unit</th>
                      <th>GST</th>
                      <th>Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modalMedicineLines.map((line, idx) => {
                      const inv = inventory.find((i) => i.id === line.inventoryId);
                      const rxItem = modalRx.items[idx];
                      const dosageStr = rxItem
                        ? `${rxItem.dosage.morning}-${rxItem.dosage.afternoon}-${rxItem.dosage.evening}-${rxItem.dosage.night} · ${rxItem.durationDays}d (${rxItem.dietPreference})`
                        : '';
                      return (
                        <tr key={`m-${line.inventoryId}-${idx}`}>
                          <td>
                            <strong>{line.brandName}</strong>
                            {rxItem?.strength ? ` (${rxItem.strength})` : ''}
                            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                              {line.productName} {inv ? `· Stock: ${inv.stockQuantity}` : ''}
                            </div>
                            {dosageStr && (
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                                Rx: {rxItem.formType} · {dosageStr}
                                {rxItem.specialOrders ? ` · ${rxItem.specialOrders}` : ''}
                              </div>
                            )}
                          </td>
                          <td style={{ fontFamily: 'monospace', fontSize: 12 }}>
                            {line.hsnCode || '-'} / {line.batchNo}
                          </td>
                          <td>
                            {line.billableCount} {line.units}
                          </td>
                          <td>₹{line.perUnitPrice} / ₹{line.mrp}</td>
                          <td style={{ fontSize: 11.5 }}>
                            {line.gstPercent}% incl. (₹{(line.cgstAmount + line.sgstAmount).toFixed(2)})
                          </td>
                          <td style={{ fontWeight: 700 }}>₹{line.amount.toFixed(2)}</td>
                        </tr>
                      );
                    })}
                    {modalMedicineLines.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                          No medicines prescribed.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 2. Lab Test Fees (Shown below Medicines ONLY if lab tests were ordered; Pharmacist can only remove declined tests) */}
            {orderedLabTests.length > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 8 }}>
                  <strong style={{ fontSize: 14 }}>2. Lab Test Bill (Required to Unlock Lab)</strong>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    {allowed && !modalPaidBill && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setEditLabRemoval((v) => !v)}
                        >
                          <Edit3 size={12} /> {editLabRemoval ? 'Done' : 'Edit (Remove Lab)'}
                        </button>
                        {removedLabTests.length > 0 && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => setRemovedLabTests([])}
                          >
                            Restore Removed Labs ({removedLabTests.length})
                          </button>
                        )}
                      </>
                    )}
                    <span className="badge">Lab Subtotal: ₹{modalLabTotal.toFixed(2)}</span>
                  </div>
                </div>
                {modalLabLines.length > 0 ? (
                  <div style={{ overflowX: 'auto' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Lab Test Name</th>
                          <th>Code</th>
                          <th>Fee (₹)</th>
                          <th>GST</th>
                          <th>Amount (₹)</th>
                          {editLabRemoval && !modalPaidBill && <th>Remove</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {modalLabLines.map((line) => (
                          <tr key={line.inventoryId}>
                            <td>
                              <strong>{line.brandName}</strong>
                              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{line.productName}</div>
                            </td>
                            <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{line.hsnCode} / {line.batchNo}</td>
                            <td>₹{line.mrp.toFixed(2)}</td>
                            <td>0%</td>
                            <td style={{ fontWeight: 700 }}>₹{line.amount.toFixed(2)}</td>
                            {editLabRemoval && !modalPaidBill && (
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger"
                                  title="Remove lab test if patient does not want it at this clinic"
                                  onClick={() =>
                                    setRemovedLabTests((prev) =>
                                      prev.includes(line.brandName) ? prev : [...prev, line.brandName]
                                    )
                                  }
                                >
                                  <Trash2 size={12} /> Remove
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="badge flow-badge-ALERT" style={{ padding: '8px 10px', whiteSpace: 'normal' }}>
                    All lab tests removed for this bill (Medicine-only billing). Lab tests remain unpaid and locked in Lab Technician queue.
                  </div>
                )}
              </div>
            )}

            {/* 3. Summed Total & Paid / Unpaid Payment Confirmation */}
            <div
              style={{
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: 12,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <div className="field">
                  <label>Previous Balance (₹)</label>
                  <input
                    type="number"
                    disabled={!allowed || Boolean(modalPaidBill)}
                    value={previousBalance}
                    onChange={(e) => setPreviousBalance(Number(e.target.value) || 0)}
                    style={{ width: 130 }}
                  />
                </div>
                <div className="field">
                  <label>Payment Mode</label>
                  <select
                    disabled={!allowed || Boolean(modalPaidBill)}
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as 'Cash' | 'UPI')}
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  Medicines: ₹{modalMedTotal.toFixed(2)}
                  {modalLabLines.length > 0 ? ` + Lab Fees: ₹${modalLabTotal.toFixed(2)}` : ''}
                  {previousBalance > 0 ? ` + Prev Bal: ₹${previousBalance.toFixed(2)}` : ''}
                </div>
                <div style={{ fontSize: 20, fontWeight: 800, margin: '4px 0 8px' }}>
                  Total Bill: ₹{modalGrandTotal.toFixed(2)}
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-sm" onClick={() => setBillModalRxId(null)}>
                    Close
                  </button>
                  {!modalPaidBill && (
                    <button
                      type="button"
                      disabled={!allowed || allModalLines.length === 0 || modalHasExpired}
                      className="btn btn-sm btn-primary"
                      onClick={handleConfirmPrescriptionBill}
                    >
                      <CheckCircle2 size={14} /> Confirm Payment &amp; Mark Paid
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </CenterModal>

      {/* CENTERED TAX INVOICE MODAL */}
      <CenterModal
        open={Boolean(activeInvoice)}
        printable
        maxWidth={860}
        title={activeInvoice ? `Tax Invoice · ${activeInvoice.saleId}` : 'Tax Invoice'}
        onClose={() => setInvoiceSaleId(null)}
      >
        {activeInvoice && (() => {
          const bTaxable = activeInvoice.items.reduce((s, i) => s + i.taxableAmount, 0);
          const bCgst = activeInvoice.items.reduce((s, i) => s + i.cgstAmount, 0);
          const bSgst = activeInvoice.items.reduce((s, i) => s + i.sgstAmount, 0);
          return (
            <>
              <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 12 }}>
                <button className="btn btn-sm btn-primary" onClick={() => window.print()}>
                  <Printer size={13} /> Print Tax Invoice
                </button>
                <button className="btn btn-sm" onClick={() => setInvoiceSaleId(null)}>
                  Close
                </button>
              </div>
              <div className="print-sheet">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: 10, marginBottom: 12 }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 16, color: '#6b21a8' }}>{clinic.establishmentName} — Pharmacy</div>
                    <div style={{ fontSize: 12 }}>{clinic.address} | Ph: {clinic.contactNumber}</div>
                    <div style={{ fontSize: 12 }}>DIN: {clinic.pharmacyDIN || '-'} | GSTIN: {clinic.gstin || '-'}</div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: 12 }}>
                    <div><strong>TAX INVOICE · {activeInvoice.saleId}</strong></div>
                    <div>Type: {activeInvoice.billType} | Mode: <b>{activeInvoice.paymentMode}</b></div>
                    <div>Date: {new Date(activeInvoice.createdAt).toLocaleString()}</div>
                  </div>
                </div>
                <div style={{ fontSize: 12.5, marginBottom: 10 }}>
                  <strong>Patient:</strong> {activeInvoice.patientName || 'Walk-in'}{' '}
                  {activeInvoice.patientMrn ? `(${activeInvoice.patientMrn})` : ''}{' '}
                  {activeInvoice.prescriptionId ? `· Rx Ref: ${activeInvoice.prescriptionId}` : ''}
                </div>
                <table className="data-table" style={{ marginBottom: 12 }}>
                  <thead>
                    <tr>
                      <th>Product / Brand</th>
                      <th>Batch / Exp</th>
                      <th>HSN / Sch</th>
                      <th>Qty</th>
                      <th>MRP</th>
                      <th>Disc</th>
                      <th>Taxable</th>
                      <th>CGST+SGST</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeInvoice.items.map((it, i) => (
                      <tr key={`${it.inventoryId}-${i}`}>
                        <td>
                          <strong>{it.brandName}</strong>
                          <div style={{ fontSize: 11, color: '#475569' }}>{it.productName} ({it.category})</div>
                        </td>
                        <td style={{ fontSize: 11.5 }}>
                          {it.batchNo}
                          {it.expiryDate ? ` / ${it.expiryDate}` : ''}
                        </td>
                        <td style={{ fontSize: 11.5 }}>{it.hsnCode || '-'} / {it.scheduleType || 'OTC'}</td>
                        <td>{it.billableCount} {it.units}</td>
                        <td>₹{it.mrp.toFixed(2)}</td>
                        <td>₹{it.discount.toFixed(2)}</td>
                        <td>₹{it.taxableAmount.toFixed(2)}</td>
                        <td>₹{it.cgstAmount.toFixed(2)} + ₹{it.sgstAmount.toFixed(2)}</td>
                        <td style={{ fontWeight: 700 }}>₹{it.amount.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ textAlign: 'right', fontSize: 12.5, lineHeight: 1.6 }}>
                  <div>Taxable: ₹{bTaxable.toFixed(2)} · CGST: ₹{bCgst.toFixed(2)} · SGST: ₹{bSgst.toFixed(2)}</div>
                  <div>Previous Balance: ₹{activeInvoice.previousBalance.toFixed(2)}</div>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>Total Paid ({activeInvoice.paymentMode}): ₹{activeInvoice.totalAmount.toFixed(2)}</div>
                </div>
              </div>
            </>
          );
        })()}
      </CenterModal>
    </div>
  );
};
