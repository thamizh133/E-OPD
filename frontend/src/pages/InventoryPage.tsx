import React, { useState } from 'react';
import { AlertTriangle, Package, Plus, Trash2, Upload } from '../components/Icons';
import { useEopd } from '../context/EopdContext';
import { canCreate, canDelete, canEdit } from '../data/rbac';
import { InventoryCategory, InventoryItem } from '../types/eopd';

const SUBCATEGORY_OPTIONS: Record<InventoryCategory, string[]> = {
  Drugs: ['Tablets', 'Capsules', 'Syrups', 'Drops', 'Ointment', 'Inhaler / Respules', 'IV Fluids'],
  Surgicals: [
    'Venflon & IV Sets',
    'Sponge & Gauze Pieces',
    'Instruments',
    'Povidone Iodine & Gloves',
    'Bandages & Adhesive Tapes',
    'Syringes & Injections',
    'Sterilization & Spirit',
  ],
  'Lab Items': ['Reagents', 'Test Strips', 'Distilled Water', 'Sample Collection Tubes', 'Containers & Fridge Essentials'],
  'Equipment & Stationaries': ['Diagnostic Apparatus (BP/SpO2/Thermometer)', 'Autoclave / ECG / Nebulizer / O2', 'Bed & Rubber Sheets', 'Stationaries & Printer'],
  'Pads & Cards': ['Referral Pads', 'Prescription Pads', 'Chronic Disease Cards'],
};

export const InventoryPage: React.FC = () => {
  const { currentRole, inventory, globalSearch, upsertInventoryItem, deleteInventoryItem, importInventoryRows } = useEopd();

  const canAdd = canCreate(currentRole, 'inventory');
  const canModify = canEdit(currentRole, 'inventory');
  const canDel = canDelete(currentRole, 'inventory');

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | InventoryCategory>('ALL');
  const [formOpen, setFormOpen] = useState(false);

  const [category, setCategory] = useState<InventoryCategory>('Drugs');
  const [subCategory, setSubCategory] = useState('Tablets');
  const [genericName, setGenericName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [batchNo, setBatchNo] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [hsnCode, setHsnCode] = useState('3004');
  const [scheduleType, setScheduleType] = useState<InventoryItem['scheduleType']>('OTC');
  const [units, setUnits] = useState('Tablets');
  const [perStripCount, setPerStripCount] = useState(10);
  const [stripsCount, setStripsCount] = useState(10);
  const [reorderLevel, setReorderLevel] = useState(30);
  const [perUnitPrice, setPerUnitPrice] = useState(5);
  const [mrp, setMrp] = useState(6);
  const [gstPercent, setGstPercent] = useState(12);

  const filtered = inventory.filter((item) => {
    if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
    const q = globalSearch.trim().toLowerCase();
    if (!q) return true;
    return `${item.genericName} ${item.brandName} ${item.batchNo} ${item.subCategory}`.toLowerCase().includes(q);
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdd) return;
    upsertInventoryItem({
      id: `INV-${Date.now().toString().slice(-4)}`,
      category,
      subCategory,
      genericName,
      brandName,
      batchNo,
      expiryDate: expiryDate || undefined,
      hsnCode: hsnCode || undefined,
      scheduleType,
      units,
      perStripCount,
      stripsCount,
      stockQuantity: perStripCount * stripsCount,
      reorderLevel,
      perUnitPrice,
      mrp,
      gstPercent,
      source: 'Manual',
    });
    setGenericName('');
    setBrandName('');
    setBatchNo('');
    setExpiryDate('');
    setFormOpen(false);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canAdd) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    const imported: InventoryItem[] = [];
    lines.slice(1).forEach((line, idx) => {
      const cols = line.split(',').map((c) => c.trim());
      if (cols.length >= 6) {
        const perStrip = Number(cols[5]) || 1;
        const strips = Number(cols[6]) || 10;
        imported.push({
          id: `INV-XLS-${Date.now().toString().slice(-4)}-${idx}`,
          category: (cols[0] as InventoryCategory) || 'Drugs',
          subCategory: cols[1] || 'Tablets',
          genericName: cols[2] || 'Imported Item',
          brandName: cols[3] || cols[2] || 'Imported',
          batchNo: cols[4] || 'XLS-01',
          units: 'Units',
          perStripCount: perStrip,
          stripsCount: strips,
          stockQuantity: perStrip * strips,
          reorderLevel: Number(cols[7]) || 20,
          perUnitPrice: Number(cols[8]) || 10,
          mrp: Number(cols[9]) || 12,
          gstPercent: Number(cols[10]) || 12,
          source: 'Excel',
        });
      }
    });
    if (imported.length > 0) importInventoryRows(imported);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ borderTop: '5px solid #99FFFF' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Inventory Registration & Dynamic Forms</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Tasks: CRUD operations · EXCEL fetch · Intent Alerts Automations. (Admin: CRUD, Pharmacist: CRU)
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {canAdd && (
              <>
                <label className="btn btn-sm flow-badge-FORMS" style={{ cursor: 'pointer' }}>
                  <Upload size={13} /> Fetch from Excel / CSV
                  <input type="file" accept=".csv" style={{ display: 'none' }} onChange={handleCsvUpload} />
                </label>
                <button className="btn btn-sm btn-primary" onClick={() => setFormOpen((v) => !v)}>
                  <Plus size={14} /> Create Inventory Item
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {formOpen && canAdd && (
        <form onSubmit={handleSave} className="card" style={{ borderLeft: '5px solid #0e9aa7' }}>
          <strong style={{ display: 'block', marginBottom: 12 }}>Create Inventory Item (Dynamic Form)</strong>
          <div className="form-grid">
            <div className="field">
              <label>Category</label>
              <select
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as InventoryCategory;
                  setCategory(nextCat);
                  setSubCategory(SUBCATEGORY_OPTIONS[nextCat][0]);
                }}
              >
                {(Object.keys(SUBCATEGORY_OPTIONS) as InventoryCategory[]).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Sub-Category</label>
              <select value={subCategory} onChange={(e) => setSubCategory(e.target.value)}>
                {SUBCATEGORY_OPTIONS[category].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Drug / Generic Name (from Doctors)</label>
              <input required value={genericName} onChange={(e) => setGenericName(e.target.value)} />
            </div>
            <div className="field">
              <label>Brand Name (Company Package Name)</label>
              <input required value={brandName} onChange={(e) => setBrandName(e.target.value)} />
            </div>
            <div className="field">
              <label>Batch No</label>
              <input required value={batchNo} onChange={(e) => setBatchNo(e.target.value)} />
            </div>
            <div className="field">
              <label>Expiry Date</label>
              <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
            </div>
            <div className="field">
              <label>HSN Code</label>
              <input value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} placeholder="3004" />
            </div>
            <div className="field">
              <label>Drug Schedule</label>
              <select value={scheduleType} onChange={(e) => setScheduleType(e.target.value as InventoryItem['scheduleType'])}>
                <option value="OTC">OTC / General</option>
                <option value="H">Schedule H</option>
                <option value="H1">Schedule H1</option>
                <option value="X">Schedule X</option>
              </select>
            </div>
            <div className="field">
              <label>Units (Strips, Pack, Numbers)</label>
              <input required value={units} onChange={(e) => setUnits(e.target.value)} />
            </div>
            <div className="field">
              <label>Per Strip / Pack Count</label>
              <input type="number" min={1} value={perStripCount} onChange={(e) => setPerStripCount(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>Total Strips / Packs (Stock = {perStripCount * stripsCount})</label>
              <input type="number" min={1} value={stripsCount} onChange={(e) => setStripsCount(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>Intent Alert Threshold</label>
              <input type="number" min={1} value={reorderLevel} onChange={(e) => setReorderLevel(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>Per Unit Price (₹)</label>
              <input type="number" step="0.1" value={perUnitPrice} onChange={(e) => setPerUnitPrice(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>MRP (₹)</label>
              <input type="number" step="0.1" value={mrp} onChange={(e) => setMrp(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>GST (%)</label>
              <input type="number" step="0.5" value={gstPercent} onChange={(e) => setGstPercent(Number(e.target.value))} />
            </div>
          </div>
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-sm btn-primary">Save Inventory Item</button>
            <button type="button" className="btn btn-sm" onClick={() => setFormOpen(false)}>Cancel</button>
          </div>
        </form>
      )}

      {inventory.some((i) => i.stockQuantity <= i.reorderLevel) && (
        <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
          <AlertTriangle size={14} /> Intent Alerts Automation: {inventory.filter((i) => i.stockQuantity <= i.reorderLevel).length} item(s) at or below reorder threshold.
        </div>
      )}

      <div className="filter-pills" style={{ marginBottom: 0 }}>
        {(['ALL', 'Drugs', 'Surgicals', 'Lab Items', 'Equipment & Stationaries', 'Pads & Cards'] as const).map((cat) => (
          <button
            key={cat}
            className={`pill-btn ${categoryFilter === cat ? 'active' : ''}`}
            onClick={() => setCategoryFilter(cat)}
          >
            <Package size={12} /> {cat}
          </button>
        ))}
      </div>

      <div className="card">
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Item & Brand</th>
                <th>Category</th>
                <th>Batch / Expiry / HSN</th>
                <th>Stock (Strip × Count)</th>
                <th>Price / MRP / GST</th>
                <th>Source / Alert</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const isLow = item.stockQuantity <= item.reorderLevel;
                const todayStr = new Date().toISOString().slice(0, 10);
                const isExpired = Boolean(item.expiryDate && item.expiryDate < todayStr);
                return (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{item.brandName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{item.genericName}</div>
                      {item.scheduleType && item.scheduleType !== 'OTC' && (
                        <span className="badge flow-badge-PENDING" style={{ marginTop: 3 }}>
                          Schedule {item.scheduleType}
                        </span>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{item.category}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{item.subCategory}</div>
                    </td>
                    <td>
                      <div style={{ fontFamily: 'monospace' }}>{item.batchNo}</div>
                      <div style={{ fontSize: 11.5, color: isExpired ? '#dc2626' : 'var(--text-muted)' }}>
                        Exp: {item.expiryDate || '-'} {item.hsnCode ? `· HSN ${item.hsnCode}` : ''}
                      </div>
                    </td>
                    <td>
                      <strong>{item.stockQuantity}</strong> {item.units}
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        ({item.stripsCount} × {item.perStripCount})
                      </div>
                    </td>
                    <td>
                      ₹{item.perUnitPrice} / MRP ₹{item.mrp} · {item.gstPercent}% GST
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        <span className="badge flow-badge-FORMS">{item.source}</span>
                        {isExpired && (
                          <span className="badge flow-badge-ALERT">Expired</span>
                        )}
                        {isLow && (
                          <span className="badge flow-badge-ALERT">
                            <AlertTriangle size={11} /> Low Stock
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {canModify && (
                          <button
                            className="btn btn-sm"
                            onClick={() => upsertInventoryItem({ ...item, stockQuantity: item.stockQuantity + 10 })}
                          >
                            +10
                          </button>
                        )}
                        {canDel && (
                          <button className="btn btn-sm btn-danger" onClick={() => deleteInventoryItem(item.id)}>
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
