import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Printer, Receipt, Trash2 } from '../components/Icons';
import { useEopd } from '../context/EopdContext';
import { canCreate } from '../data/rbac';
import { calcIndianGstLine } from '../utils/clinical';
import { BillLineItem } from '../types/eopd';

export const BillingPage: React.FC = () => {
  const {
    currentRole,
    clinic,
    prescriptions,
    patients,
    inventory,
    bills,
    selectedPrescriptionId,
    setSelectedPrescriptionId,
    finalizeBill,
  } = useEopd();

  const allowed = canCreate(currentRole, 'billing');
  const [tab, setTab] = useState<'E-Prescription' | 'Proprietary'>('E-Prescription');
  const [rxLines, setRxLines] = useState<BillLineItem[]>([]);
  const [propLines, setPropLines] = useState<BillLineItem[]>([]);
  const [previousBalance, setPreviousBalance] = useState(0);
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI'>('UPI');
  const [selectedPropInvId, setSelectedPropInvId] = useState(inventory[0]?.id || '');
  const [propQty, setPropQty] = useState(1);
  const [lastBillId, setLastBillId] = useState('');
  const [selectedSaleId, setSelectedSaleId] = useState('');

  const rx = prescriptions.find((p) => p.id === selectedPrescriptionId) || prescriptions[0];
  const rxPatient = patients.find((p) => p.mrn === rx?.patientMrn);
  const rxBill = rx ? bills.find((b) => b.prescriptionId === rx.id) : undefined;
  const todayStr = new Date().toISOString().slice(0, 10);

  // Sync E-Prescription items into billable lines (MRP-inclusive CGST+SGST & ? QUANTITY CHANGE support)
  useEffect(() => {
    if (!rx) {
      setRxLines([]);
      return;
    }
    const mapped: BillLineItem[] = rx.items.map((item) => {
      const inv =
        inventory.find((i) => i.id === item.inventoryId) ||
        inventory.find((i) => i.genericName.toLowerCase().includes(item.drugName.toLowerCase())) ||
        inventory[0];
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
    });
    setRxLines(mapped);
  }, [rx?.id, inventory]);

  const recalcLine = (line: BillLineItem, nextCount: number, nextDiscount: number): BillLineItem => {
    const calc = calcIndianGstLine(line.perUnitPrice, line.mrp, nextCount, nextDiscount, line.gstPercent);
    return {
      ...line,
      billableCount: nextCount,
      discount: nextDiscount,
      taxableAmount: calc.taxableAmount,
      cgstAmount: calc.cgstAmount,
      sgstAmount: calc.sgstAmount,
      amount: calc.amount,
    };
  };

  const activeLines = tab === 'E-Prescription' ? rxLines : propLines;
  const setActiveLines = tab === 'E-Prescription' ? setRxLines : setPropLines;
  const taxableTotal = Number(activeLines.reduce((sum, l) => sum + l.taxableAmount, 0).toFixed(2));
  const cgstTotal = Number(activeLines.reduce((sum, l) => sum + l.cgstAmount, 0).toFixed(2));
  const sgstTotal = Number(activeLines.reduce((sum, l) => sum + l.sgstAmount, 0).toFixed(2));
  const subTotal = activeLines.reduce((sum, l) => sum + l.amount, 0);
  const grandTotal = Number((subTotal + previousBalance).toFixed(2));

  const hasExpiredItem = activeLines.some((l) => Boolean(l.expiryDate && l.expiryDate < todayStr));

  const addProprietaryItem = () => {
    const inv = inventory.find((i) => i.id === selectedPropInvId) || inventory[0];
    if (!inv) return;
    const calc = calcIndianGstLine(inv.perUnitPrice, inv.mrp, propQty, 0, inv.gstPercent);
    setPropLines((prev) => [
      ...prev,
      {
        inventoryId: inv.id,
        batchNo: inv.batchNo,
        expiryDate: inv.expiryDate,
        hsnCode: inv.hsnCode,
        scheduleType: inv.scheduleType,
        productName: inv.genericName,
        brandName: inv.brandName,
        category: inv.category,
        units: inv.units,
        perUnitPrice: calc.effectiveUnitPrice,
        billableCount: propQty,
        mrp: inv.mrp,
        discount: 0,
        gstPercent: inv.gstPercent,
        taxableAmount: calc.taxableAmount,
        cgstAmount: calc.cgstAmount,
        sgstAmount: calc.sgstAmount,
        amount: calc.amount,
      },
    ]);
  };

  const handleFinalize = () => {
    if (!allowed || activeLines.length === 0 || hasExpiredItem) return;
    const bill = finalizeBill(
      tab,
      activeLines,
      previousBalance,
      paymentMode,
      tab === 'E-Prescription' ? rx?.id : undefined,
      tab === 'E-Prescription' ? rxPatient?.mrn : undefined,
      tab === 'E-Prescription' ? rxPatient?.name : 'Walk-in Proprietary Sale'
    );
    setLastBillId(bill.saleId);
    setSelectedSaleId(bill.saleId);
    if (tab === 'Proprietary') setPropLines([]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card no-print">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Pharmacy & Billing (Drug Delivery · MRP-Inclusive GST)</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Dispense E-Prescriptions or proprietary items with CGST/SGST calculation and Cash/UPI billing.
            </p>
          </div>
          <span className="badge flow-badge-PHARMACIST">
            <Receipt size={12} /> PHARMACIST · DIN: {clinic.pharmacyDIN || '-'}
          </span>
        </div>

        <div className="filter-pills" style={{ marginTop: 14, marginBottom: 0 }}>
          <button className={`pill-btn ${tab === 'E-Prescription' ? 'active' : ''}`} onClick={() => setTab('E-Prescription')}>
            Billing from E-Prescription
          </button>
          <button className={`pill-btn ${tab === 'Proprietary' ? 'active' : ''}`} onClick={() => setTab('Proprietary')}>
            Billing of Proprietary Items
          </button>
        </div>
      </div>

      {!allowed && (
        <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8 }}>
          Role {currentRole} cannot create bills. Switch to PHARMACIST to dispense & finalize billing.
        </div>
      )}

      {tab === 'E-Prescription' && rxPatient?.allergies && (
        <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
          Patient Allergy Alert ({rxPatient.name}): {rxPatient.allergies} — verify before dispensing!
        </div>
      )}

      {hasExpiredItem && (
        <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
          Expired Batch Blocked: One or more selected items are past expiry date and cannot be dispensed.
        </div>
      )}

      <div className="card">
        {tab === 'E-Prescription' ? (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            <div className="field" style={{ minWidth: 300 }}>
              <label>Select E-Prescription</label>
              <select value={rx?.id || ''} onChange={(e) => setSelectedPrescriptionId(e.target.value)}>
                {prescriptions.map((p) => {
                  const pt = patients.find((x) => x.mrn === p.patientMrn);
                  const paidBill = bills.find((b) => b.prescriptionId === p.id);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.id} — {pt?.name} ({pt?.mrn}) [{paidBill ? 'Paid' : 'Unpaid'}]
                    </option>
                  );
                })}
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {rx && (
                <span className={`badge ${rxBill ? 'flow-badge-DOCTOR' : 'flow-badge-ALERT'}`}>
                  {rxBill ? `Bill Paid (${rxBill.saleId} · ₹${rxBill.totalAmount.toFixed(2)})` : 'Bill Unpaid'}
                </span>
              )}
              <span className="badge flow-badge-PENDING">? Quantity Change enabled · Selling Price capped ≤ MRP</span>
            </div>
          </div>
        ) : (
          <div className="form-grid" style={{ alignItems: 'end', marginBottom: 14 }}>
            <div className="field">
              <label>Select Proprietary / Surgical / OTC Item</label>
              <select value={selectedPropInvId} onChange={(e) => setSelectedPropInvId(e.target.value)}>
                {inventory.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.brandName} ({inv.genericName}) · Batch {inv.batchNo} · Stock {inv.stockQuantity}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Billable Counts</label>
              <input type="number" min={1} value={propQty} onChange={(e) => setPropQty(Number(e.target.value))} />
            </div>
            <button type="button" disabled={!allowed} className="btn flow-badge-PHARMACIST" onClick={addProprietaryItem}>
              <Plus size={14} /> Add Item to Bill
            </button>
          </div>
        )}

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Product / Brand (Batch & Expiry)</th>
                <th>Category / HSN</th>
                <th>Unit ₹ / MRP</th>
                <th>{tab === 'E-Prescription' ? 'Rx → Billable Count' : 'Billable Count'}</th>
                <th>Discount (₹)</th>
                <th>CGST + SGST</th>
                <th>Amount (₹)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {activeLines.map((line, idx) => {
                const inv = inventory.find((i) => i.id === line.inventoryId);
                const overStock = inv ? line.billableCount > inv.stockQuantity : false;
                const isExpired = Boolean(line.expiryDate && line.expiryDate < todayStr);
                return (
                  <tr key={`${line.inventoryId}-${idx}`}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{line.brandName}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        {line.productName} · Batch: <span style={{ fontFamily: 'monospace' }}>{line.batchNo}</span>
                        {line.expiryDate ? ` · Exp: ${line.expiryDate}` : ''}
                      </div>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                        {line.scheduleType && line.scheduleType !== 'OTC' && (
                          <span className="badge flow-badge-PENDING">Schedule {line.scheduleType}</span>
                        )}
                        {isExpired && <span className="badge flow-badge-ALERT">Expired</span>}
                        {overStock && (
                          <span className="badge flow-badge-ALERT">Exceeds Stock ({inv?.stockQuantity})</span>
                        )}
                      </div>
                    </td>
                    <td>
                      {line.category}
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {line.units} {line.hsnCode ? `· HSN ${line.hsnCode}` : ''}
                      </div>
                    </td>
                    <td>
                      ₹{line.perUnitPrice} / MRP ₹{line.mrp}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {line.prescribedCount !== undefined && (
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Rx: {line.prescribedCount} →</span>
                        )}
                        <input
                          type="number"
                          min={0}
                          disabled={!allowed}
                          style={{ width: 64, padding: '4px 6px', border: '1px solid var(--border-strong)', borderRadius: 6 }}
                          value={line.billableCount}
                          onChange={(e) => {
                            const cnt = Number(e.target.value);
                            setActiveLines((prev) => prev.map((l, i) => (i === idx ? recalcLine(l, cnt, l.discount) : l)));
                          }}
                        />
                      </div>
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        disabled={!allowed}
                        style={{ width: 64, padding: '4px 6px', border: '1px solid var(--border-strong)', borderRadius: 6 }}
                        value={line.discount}
                        onChange={(e) => {
                          const disc = Number(e.target.value);
                          setActiveLines((prev) => prev.map((l, i) => (i === idx ? recalcLine(l, l.billableCount, disc) : l)));
                        }}
                      />
                    </td>
                    <td style={{ fontSize: 12 }}>
                      <div>{line.gstPercent}% incl.</div>
                      <div style={{ color: 'var(--text-muted)' }}>
                        ₹{line.cgstAmount.toFixed(2)} + ₹{line.sgstAmount.toFixed(2)}
                      </div>
                    </td>
                    <td style={{ fontWeight: 700 }}>₹{line.amount.toFixed(2)}</td>
                    <td>
                      <button
                        className="btn btn-sm"
                        disabled={!allowed}
                        onClick={() => setActiveLines((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {activeLines.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No billable items added yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14 }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <div className="field">
              <label>Previous Balance (₹)</label>
              <input
                type="number"
                disabled={!allowed}
                value={previousBalance}
                onChange={(e) => setPreviousBalance(Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label>Payment Mode</label>
              <select disabled={!allowed} value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as 'Cash' | 'UPI')}>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
              </select>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              GSTIN: {clinic.gstin || '-'} · Taxable: ₹{taxableTotal.toFixed(2)} · CGST: ₹{cgstTotal.toFixed(2)} + SGST: ₹{sgstTotal.toFixed(2)}
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, margin: '4px 0 8px' }}>Total Amount: ₹{grandTotal.toFixed(2)}</div>
            <button disabled={!allowed || activeLines.length === 0 || hasExpiredItem} className="btn btn-primary" onClick={handleFinalize}>
              <CheckCircle2 size={15} /> Finalize Drug Delivery & Deduct Stock
            </button>
          </div>
        </div>

        {lastBillId && (
          <div className="badge flow-badge-DOCTOR" style={{ marginTop: 12, padding: '8px 12px', borderRadius: 8 }}>
            Bill {lastBillId} finalized ({paymentMode}) and Inventory stock updated.
          </div>
        )}
      </div>

      {prescriptions.length > 0 && (
        <div className="card no-print">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <strong>E-Prescription Payment Status (Paid / Unpaid)</strong>
            <span className="badge">
              {prescriptions.filter((p) => !bills.some((b) => b.prescriptionId === p.id)).length} Unpaid
            </span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rx ID &amp; Date</th>
                  <th>Patient &amp; MRN</th>
                  <th>Doctor &amp; Diagnosis</th>
                  <th>Medicines</th>
                  <th>Bill Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {[...prescriptions]
                  .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .map((p) => {
                    const pt = patients.find((x) => x.mrn === p.patientMrn);
                    const paidBill = bills.find((b) => b.prescriptionId === p.id);
                    return (
                      <tr key={`rx-pay-${p.id}`}>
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
                          <div>{p.referredBy || '-'}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{p.diagnosis || '-'}</div>
                        </td>
                        <td style={{ fontSize: 12 }}>
                          {p.items.map((it) => `${it.drugName} × ${it.totalUnits}`).join(', ') || '-'}
                        </td>
                        <td>
                          {paidBill ? (
                            <div>
                              <span className="badge flow-badge-DOCTOR">Paid</span>
                              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                                {paidBill.saleId} · ₹{paidBill.totalAmount.toFixed(2)} ({paidBill.paymentMode})
                              </div>
                            </div>
                          ) : (
                            <span className="badge flow-badge-ALERT">Unpaid</span>
                          )}
                        </td>
                        <td>
                          {paidBill ? (
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => setSelectedSaleId(paidBill.saleId)}
                            >
                              View Invoice
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => {
                                setTab('E-Prescription');
                                setSelectedPrescriptionId(p.id);
                              }}
                            >
                              Bill Now →
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {bills.length > 0 && (
        <div className="card no-print">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong>Completed Pharmacy Bills (Sale IDs)</strong>
            <button className="btn btn-sm btn-primary" onClick={() => window.print()}>
              <Printer size={13} /> Print Selected Tax Invoice
            </button>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Sale ID</th>
                <th>Type</th>
                <th>Patient / Ref</th>
                <th>Items</th>
                <th>Payment</th>
                <th>Bill Status</th>
                <th>Total</th>
                <th>Invoice</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((b) => {
                const active = (selectedSaleId || bills[0]?.saleId) === b.saleId;
                return (
                  <tr key={b.saleId} style={{ background: active ? 'var(--bg-muted)' : undefined }}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{b.saleId}</td>
                    <td><span className="badge flow-badge-PHARMACIST">{b.billType}</span></td>
                    <td>{b.patientName} {b.patientMrn ? `(${b.patientMrn})` : ''}</td>
                    <td>{b.items.map((i) => `${i.brandName} × ${i.billableCount}`).join(', ')}</td>
                    <td>{b.paymentMode}</td>
                    <td><span className="badge flow-badge-DOCTOR">Paid</span></td>
                    <td style={{ fontWeight: 700 }}>₹{b.totalAmount.toFixed(2)}</td>
                    <td>
                      <button className="btn btn-sm" onClick={() => setSelectedSaleId(b.saleId)}>
                        View Invoice
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {(() => {
        const activeBill = bills.find((b) => b.saleId === (selectedSaleId || bills[0]?.saleId));
        if (!activeBill) return null;
        const bTaxable = activeBill.items.reduce((s, i) => s + i.taxableAmount, 0);
        const bCgst = activeBill.items.reduce((s, i) => s + i.cgstAmount, 0);
        const bSgst = activeBill.items.reduce((s, i) => s + i.sgstAmount, 0);
        return (
          <div className="print-sheet">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: 10, marginBottom: 12 }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 16, color: '#6b21a8' }}>{clinic.establishmentName} — Pharmacy</div>
                <div style={{ fontSize: 12 }}>{clinic.address} | Ph: {clinic.contactNumber}</div>
                <div style={{ fontSize: 12 }}>DIN: {clinic.pharmacyDIN || '-'} | GSTIN: {clinic.gstin || '-'}</div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 12 }}>
                <div><strong>TAX INVOICE · {activeBill.saleId}</strong></div>
                <div>Type: {activeBill.billType} | Mode: <b>{activeBill.paymentMode}</b></div>
                <div>Date: {new Date(activeBill.createdAt).toLocaleString()}</div>
              </div>
            </div>
            <div style={{ fontSize: 12.5, marginBottom: 10 }}>
              <strong>Patient:</strong> {activeBill.patientName || 'Walk-in'}{' '}
              {activeBill.patientMrn ? `(${activeBill.patientMrn})` : ''}{' '}
              {activeBill.prescriptionId ? `· Rx Ref: ${activeBill.prescriptionId}` : ''}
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
                {activeBill.items.map((it, i) => (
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
              <div>Previous Balance: ₹{activeBill.previousBalance.toFixed(2)}</div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>Total Paid ({activeBill.paymentMode}): ₹{activeBill.totalAmount.toFixed(2)}</div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
