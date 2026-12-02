import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Printer, Receipt, Trash2 } from '../components/Icons';
import { useEopd } from '../context/EopdContext';
import { canCreate } from '../data/rbac';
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

  const rx = prescriptions.find((p) => p.id === selectedPrescriptionId) || prescriptions[0];
  const rxPatient = patients.find((p) => p.mrn === rx?.patientMrn);

  // Sync E-Prescription items into billable lines (with ? QUANTITY CHANGE support)
  useEffect(() => {
    if (!rx) {
      setRxLines([]);
      return;
    }
    const mapped: BillLineItem[] = rx.items.map((item) => {
      const inv = inventory.find((i) => i.id === item.inventoryId) || inventory[0];
      const count = item.totalUnits || 1;
      const base = (inv?.perUnitPrice ?? 0) * count;
      const gst = (base * (inv?.gstPercent ?? 0)) / 100;
      return {
        inventoryId: inv?.id || item.inventoryId,
        batchNo: inv?.batchNo || '-',
        productName: inv?.genericName || item.drugName,
        brandName: inv?.brandName || item.drugName,
        category: inv?.category || 'Drugs',
        units: inv?.units || item.formType,
        perUnitPrice: inv?.perUnitPrice ?? 0,
        prescribedCount: count,
        billableCount: count,
        mrp: inv?.mrp ?? 0,
        discount: 0,
        gstPercent: inv?.gstPercent ?? 0,
        amount: Number((base + gst).toFixed(2)),
      };
    });
    setRxLines(mapped);
  }, [rx?.id, inventory]);

  const recalcLine = (line: BillLineItem, nextCount: number, nextDiscount: number): BillLineItem => {
    const base = line.perUnitPrice * nextCount;
    const afterDiscount = Math.max(0, base - nextDiscount);
    const gst = (afterDiscount * line.gstPercent) / 100;
    return {
      ...line,
      billableCount: nextCount,
      discount: nextDiscount,
      amount: Number((afterDiscount + gst).toFixed(2)),
    };
  };

  const activeLines = tab === 'E-Prescription' ? rxLines : propLines;
  const setActiveLines = tab === 'E-Prescription' ? setRxLines : setPropLines;
  const subTotal = activeLines.reduce((sum, l) => sum + l.amount, 0);
  const grandTotal = Number((subTotal + previousBalance).toFixed(2));

  const addProprietaryItem = () => {
    const inv = inventory.find((i) => i.id === selectedPropInvId);
    if (!inv) return;
    const base = inv.perUnitPrice * propQty;
    const gst = (base * inv.gstPercent) / 100;
    setPropLines((prev) => [
      ...prev,
      {
        inventoryId: inv.id,
        batchNo: inv.batchNo,
        productName: inv.genericName,
        brandName: inv.brandName,
        category: inv.category,
        units: inv.units,
        perUnitPrice: inv.perUnitPrice,
        billableCount: propQty,
        mrp: inv.mrp,
        discount: 0,
        gstPercent: inv.gstPercent,
        amount: Number((base + gst).toFixed(2)),
      },
    ]);
  };

  const handleFinalize = () => {
    if (!allowed || activeLines.length === 0) return;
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
    if (tab === 'Proprietary') setPropLines([]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ borderTop: '5px solid #e1d5e7' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Pharmacy & Billing (Drug Delivery)</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Pharmacist: READ E-Prescription · CRU Billing & Proprietary Items · Supports `? QUANTITY CHANGE` & Cash/UPI.
            </p>
          </div>
          <span className="badge flow-badge-PHARMACIST">
            <Receipt size={12} /> PHARMACIST · DIN: {clinic.pharmacyDIN}
          </span>
        </div>

        <div className="filter-pills" style={{ marginTop: 14, marginBottom: 0 }}>
          <button className={`pill-btn ${tab === 'E-Prescription' ? 'active' : ''}`} onClick={() => setTab('E-Prescription')}>
            Billing from E-Prescription (READ Rx)
          </button>
          <button className={`pill-btn ${tab === 'Proprietary' ? 'active' : ''}`} onClick={() => setTab('Proprietary')}>
            Billing of Proprietary Items (CRU)
          </button>
        </div>
      </div>

      {!allowed && (
        <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8 }}>
          Role {currentRole} cannot create bills. Switch to PHARMACIST to dispense & finalize billing.
        </div>
      )}

      <div className="card">
        {tab === 'E-Prescription' ? (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            <div className="field" style={{ minWidth: 280 }}>
              <label>Select E-Prescription (READ ONLY Source)</label>
              <select value={rx?.id || ''} onChange={(e) => setSelectedPrescriptionId(e.target.value)}>
                {prescriptions.map((p) => {
                  const pt = patients.find((x) => x.mrn === p.patientMrn);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.id} — {pt?.name} ({pt?.mrn})
                    </option>
                  );
                })}
              </select>
            </div>
            <span className="badge flow-badge-PENDING">? Quantity Change enabled on Billable Counts</span>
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
                <th>Product / Brand (Batch)</th>
                <th>Category / Units</th>
                <th>Unit ₹ / MRP</th>
                <th>{tab === 'E-Prescription' ? 'Rx → Billable Count' : 'Billable Count'}</th>
                <th>Discount (₹)</th>
                <th>GST (%)</th>
                <th>Amount (₹)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {activeLines.map((line, idx) => (
                <tr key={`${line.inventoryId}-${idx}`}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{line.brandName}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      {line.productName} · Batch: <span style={{ fontFamily: 'monospace' }}>{line.batchNo}</span>
                    </div>
                  </td>
                  <td>
                    {line.category}
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{line.units}</div>
                  </td>
                  <td>
                    ₹{line.perUnitPrice} / ₹{line.mrp}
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
                  <td>{line.gstPercent}%</td>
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
              ))}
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
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>GSTIN: {clinic.gstin}</div>
            <div style={{ fontSize: 20, fontWeight: 800, margin: '4px 0 8px' }}>Total Amount: ₹{grandTotal.toFixed(2)}</div>
            <button disabled={!allowed || activeLines.length === 0} className="btn btn-primary" onClick={handleFinalize}>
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

      {bills.length > 0 && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong>Completed Pharmacy Bills (Sale IDs)</strong>
            <button className="btn btn-sm" onClick={() => window.print()}>
              <Printer size={13} /> Print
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
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((b) => (
                <tr key={b.saleId}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{b.saleId}</td>
                  <td><span className="badge flow-badge-PHARMACIST">{b.billType}</span></td>
                  <td>{b.patientName} {b.patientMrn ? `(${b.patientMrn})` : ''}</td>
                  <td>{b.items.map((i) => `${i.brandName} × ${i.billableCount}`).join(', ')}</td>
                  <td>{b.paymentMode}</td>
                  <td style={{ fontWeight: 700 }}>₹{b.totalAmount.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
