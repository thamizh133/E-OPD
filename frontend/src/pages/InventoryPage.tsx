import React, { useState } from 'react';
import { AlertTriangle, Download, Edit3, Package, Plus, Trash2, Upload } from '../components/Icons';
import { CenterModal } from '../components/CenterModal';
import { useConfirm } from '../components/ConfirmDialog';
import { useEopd } from '../context/EopdContext';
import { canCreate, canDelete, canEdit } from '../data/rbac';
import { InventoryCategory, InventoryItem } from '../types/eopd';

const DEFAULT_CATEGORY_MAP: Record<string, string[]> = {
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
  const { currentRole, clinic, saveClinic, inventory, globalSearch, upsertInventoryItem, deleteInventoryItem, importInventoryRows } = useEopd();

  const canAdd = canCreate(currentRole, 'inventory');
  const canModify = canEdit(currentRole, 'inventory');
  const canDel = canDelete(currentRole, 'inventory');
  const canPersistClinic = canEdit(currentRole, 'clinic');
  const confirm = useConfirm();

  const [localCategoryMap, setLocalCategoryMap] = useState<Record<string, string[]>>(
    () => clinic.inventoryCategories || DEFAULT_CATEGORY_MAP
  );
  const categoryMap = clinic.inventoryCategories || localCategoryMap;
  const categoryNames = Object.keys(categoryMap);

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | InventoryCategory>('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [catManagerOpen, setCatManagerOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newSubInputs, setNewSubInputs] = useState<Record<string, string>>({});
  const [catErr, setCatErr] = useState('');

  const updateCategories = (next: Record<string, string[]>) => {
    setLocalCategoryMap(next);
    if (canPersistClinic) {
      saveClinic({ ...clinic, inventoryCategories: next });
    }
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    setCatErr('');
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setCatErr('Category name is required.');
      return;
    }
    if (categoryNames.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setCatErr(`Category "${trimmed}" already exists.`);
      return;
    }
    updateCategories({ ...categoryMap, [trimmed]: ['General'] });
    setNewCategoryName('');
  };

  const handleDeleteCategory = async (cat: string) => {
    if (categoryNames.length <= 1) {
      setCatErr('At least one category must remain.');
      return;
    }
    const ok = await confirm({
      title: 'Delete Inventory Category',
      message: `Delete category "${cat}" and its subcategories?`,
      confirmLabel: 'Delete Category',
      variant: 'danger',
    });
    if (!ok) return;
    const next = { ...categoryMap };
    delete next[cat];
    updateCategories(next);
    if (categoryFilter === cat) setCategoryFilter('ALL');
    if (category === cat) {
      const first = Object.keys(next)[0];
      setCategory(first);
      setSubCategory(next[first]?.[0] || '');
    }
  };

  const handleAddSubCategory = (cat: string) => {
    setCatErr('');
    const trimmed = (newSubInputs[cat] || '').trim();
    if (!trimmed) {
      setCatErr(`Enter a subcategory name for ${cat}.`);
      return;
    }
    const currentSubs = categoryMap[cat] || [];
    if (currentSubs.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setCatErr(`Subcategory "${trimmed}" already exists in ${cat}.`);
      return;
    }
    updateCategories({ ...categoryMap, [cat]: [...currentSubs, trimmed] });
    setNewSubInputs((prev) => ({ ...prev, [cat]: '' }));
  };

  const handleDeleteSubCategory = async (cat: string, sub: string) => {
    const currentSubs = categoryMap[cat] || [];
    if (currentSubs.length <= 1) {
      setCatErr(`At least one subcategory is required in ${cat}.`);
      return;
    }
    const ok = await confirm({
      title: 'Delete Subcategory',
      message: `Remove subcategory "${sub}" from "${cat}"?`,
      confirmLabel: 'Delete Subcategory',
      variant: 'danger',
    });
    if (!ok) return;
    const nextSubs = currentSubs.filter((s) => s !== sub);
    updateCategories({ ...categoryMap, [cat]: nextSubs });
    if (category === cat && subCategory === sub) {
      setSubCategory(nextSubs[0] || '');
    }
  };

  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<InventoryCategory>(categoryNames[0] || 'Drugs');
  const [subCategory, setSubCategory] = useState(categoryMap[categoryNames[0] || 'Drugs']?.[0] || 'Tablets');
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

  const startEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    setCategory(item.category);
    setSubCategory(item.subCategory);
    setGenericName(item.genericName);
    setBrandName(item.brandName);
    setBatchNo(item.batchNo);
    setExpiryDate(item.expiryDate || '');
    setHsnCode(item.hsnCode || '');
    setScheduleType(item.scheduleType || 'OTC');
    setUnits(item.units);
    setPerStripCount(item.perStripCount);
    setStripsCount(item.stripsCount);
    setReorderLevel(item.reorderLevel);
    setPerUnitPrice(item.perUnitPrice);
    setMrp(item.mrp);
    setGstPercent(item.gstPercent);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdd && !canModify) return;
    if (editingId) {
      const ok = await confirm({
        title: 'Update Inventory Item',
        message: `Save updated stock/pricing details for ${brandName || genericName}?`,
        confirmLabel: 'Confirm Update',
        variant: 'primary',
      });
      if (!ok) return;
    }
    upsertInventoryItem({
      id: editingId || `INV-${Date.now().toString().slice(-4)}`,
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
    setEditingId(null);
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
          units: cols[11] || 'Units',
          perStripCount: perStrip,
          stripsCount: strips,
          stockQuantity: perStrip * strips,
          reorderLevel: Number(cols[7]) || 20,
          perUnitPrice: Number(cols[8]) || 10,
          mrp: Number(cols[9]) || 12,
          gstPercent: Number(cols[10]) || 12,
          expiryDate: cols[12] || undefined,
          hsnCode: cols[13] || undefined,
          scheduleType: (['OTC', 'H', 'H1', 'X'].includes(cols[14]) ? cols[14] : 'OTC') as InventoryItem['scheduleType'],
          source: 'Excel',
        });
      }
    });
    if (imported.length > 0) importInventoryRows(imported);
    e.target.value = '';
  };

  const handleDownloadCsvTemplate = () => {
    const headers = [
      'Category',
      'SubCategory',
      'GenericName',
      'BrandName',
      'BatchNo',
      'PerStripCount',
      'StripsCount',
      'ReorderLevel',
      'PerUnitPrice',
      'MRP',
      'GSTPercent',
      'Units',
      'ExpiryDate',
      'HSNCode',
      'ScheduleType',
    ];
    const sampleRows = [
      ['Drugs', 'Tablets', 'Paracetamol 650mg', 'Dolo 650', 'B2601', '15', '20', '60', '2.0', '2.5', '12', 'Tablets', '2027-12-31', '3004', 'OTC'],
      ['Surgicals', 'Syringes & Injections', 'Disposable Syringe 5ml', 'Dispovan 5ml', 'S2604', '1', '100', '30', '6.0', '8.0', '12', 'Numbers', '2028-06-30', '9018', 'OTC'],
    ];
    const csv = [headers.join(','), ...sampleRows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'inventory_import_template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const closeForm = () => {
    setEditingId(null);
    setFormOpen(false);
  };

  const renderInventoryForm = () => (
    <form onSubmit={handleSave}>
      <div className="form-grid">
        <div className="field">
          <label>Category</label>
          <select
            value={category}
            onChange={(e) => {
              const nextCat = e.target.value as InventoryCategory;
              setCategory(nextCat);
              setSubCategory((categoryMap[nextCat] || [])[0] || '');
            }}
          >
            {categoryNames.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Sub-Category</label>
          <select value={subCategory} onChange={(e) => setSubCategory(e.target.value)}>
            {(categoryMap[category] || []).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Drug / Generic Name<span className="req">*</span></label>
          <input required value={genericName} onChange={(e) => setGenericName(e.target.value)} />
        </div>
        <div className="field">
          <label>Brand Name<span className="req">*</span></label>
          <input required value={brandName} onChange={(e) => setBrandName(e.target.value)} />
        </div>
        <div className="field">
          <label>Batch No<span className="req">*</span></label>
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
          <label>Units (Strips, Pack, Numbers)<span className="req">*</span></label>
          <input required value={units} onChange={(e) => setUnits(e.target.value)} />
        </div>
        <div className="field">
          <label>Per Strip / Pack Count<span className="req">*</span></label>
          <input type="number" min={1} required value={perStripCount} onChange={(e) => setPerStripCount(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>Total Strips / Packs (Stock = {perStripCount * stripsCount})<span className="req">*</span></label>
          <input type="number" min={1} required value={stripsCount} onChange={(e) => setStripsCount(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>Low-Stock Reorder Threshold<span className="req">*</span></label>
          <input type="number" min={1} required value={reorderLevel} onChange={(e) => setReorderLevel(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>Per Unit Price (₹)<span className="req">*</span></label>
          <input type="number" min={0} step="0.1" required value={perUnitPrice} onChange={(e) => setPerUnitPrice(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>MRP (₹)<span className="req">*</span></label>
          <input type="number" min={0} step="0.1" required value={mrp} onChange={(e) => setMrp(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>GST (%)<span className="req">*</span></label>
          <input type="number" min={0} max={28} step="0.5" required value={gstPercent} onChange={(e) => setGstPercent(Number(e.target.value))} />
        </div>
      </div>
      <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
        <button type="submit" className="btn btn-sm btn-primary">
          {editingId ? 'Update Inventory Item' : 'Save Inventory Item'}
        </button>
        <button type="button" className="btn btn-sm" onClick={closeForm}>
          Cancel
        </button>
      </div>
      <div className="req-note">Fields marked with <span className="req">*</span> are required.</div>
    </form>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Inventory Registration & Dynamic Forms</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Manage stock entries, bulk Excel/CSV imports, and low-stock reorder alerts.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {canAdd && (
              <>
                <button type="button" className="btn btn-sm" onClick={handleDownloadCsvTemplate}>
                  <Download size={13} /> CSV Template
                </button>
                <label className="btn btn-sm flow-badge-FORMS" style={{ cursor: 'pointer' }}>
                  <Upload size={13} /> Fetch from Excel / CSV
                  <input type="file" accept=".csv" style={{ display: 'none' }} onChange={handleCsvUpload} />
                </label>
                <button className="btn btn-sm" onClick={() => setCatManagerOpen((v) => !v)}>
                  Manage Categories
                </button>
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    if (editingId) {
                      setEditingId(null);
                      setFormOpen(true);
                    } else {
                      setFormOpen((v) => !v);
                    }
                  }}
                >
                  <Plus size={14} /> Create Inventory Item
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {catManagerOpen && canAdd && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <strong style={{ fontSize: 15 }}>Manage Categories &amp; Subcategories</strong>
            <button type="button" className="btn btn-sm" onClick={() => setCatManagerOpen(false)}>Close</button>
          </div>

          <form onSubmit={handleAddCategory} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end', marginBottom: 12 }}>
            <div className="field" style={{ flex: '1 1 220px' }}>
              <label>New Category Name<span className="req">*</span></label>
              <input
                required
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="e.g. Consumables"
              />
            </div>
            <button type="submit" className="btn btn-sm btn-primary">
              <Plus size={13} /> Add Category
            </button>
            <span className="req-note" style={{ marginTop: 0 }}>Fields marked with <span className="req">*</span> are required.</span>
          </form>

          {catErr && (
            <div className="badge flow-badge-ALERT" style={{ padding: '6px 10px', borderRadius: 8, marginBottom: 10 }}>
              {catErr}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
            {categoryNames.map((cat) => (
              <div key={cat} style={{ border: '1px solid var(--border-subtle)', borderRadius: 10, padding: 12, background: 'var(--bg-muted)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>{cat}</strong>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    title="Delete category"
                    onClick={() => handleDeleteCategory(cat)}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {(categoryMap[cat] || []).map((sub) => (
                    <span
                      key={sub}
                      className="badge"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 8px', background: '#ffffff' }}
                    >
                      {sub}
                      <button
                        type="button"
                        onClick={() => handleDeleteSubCategory(cat, sub)}
                        title="Remove subcategory"
                        style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 0, fontWeight: 700, color: '#dc2626' }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    style={{ flex: 1, padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-strong)', fontSize: 12 }}
                    placeholder="Add subcategory..."
                    value={newSubInputs[cat] || ''}
                    onChange={(e) => setNewSubInputs((prev) => ({ ...prev, [cat]: e.target.value }))}
                  />
                  <button type="button" className="btn btn-sm" onClick={() => handleAddSubCategory(cat)}>
                    Add
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {formOpen && !editingId && canAdd && (
        <div className="card">
          <strong style={{ display: 'block', marginBottom: 12 }}>Create Inventory Item</strong>
          {renderInventoryForm()}
        </div>
      )}

      <CenterModal
        open={Boolean(formOpen && editingId && canModify)}
        title={`Edit Inventory Item${brandName ? ` — ${brandName}` : ''}`}
        maxWidth={820}
        onClose={closeForm}
      >
        {renderInventoryForm()}
      </CenterModal>

      {inventory.some((i) => i.stockQuantity <= i.reorderLevel) && (
        <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, whiteSpace: 'normal' }}>
          <AlertTriangle size={14} /> Low-Stock Alerts: {inventory.filter((i) => i.stockQuantity <= i.reorderLevel).length} item(s) at or below reorder threshold.
        </div>
      )}

      <div className="filter-pills" style={{ marginBottom: 0 }}>
        {(['ALL', ...categoryNames] as const).map((cat) => (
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
                          <>
                            <button
                              className="btn btn-sm"
                              title="Edit item"
                              onClick={() => startEdit(item)}
                            >
                              <Edit3 size={12} />
                            </button>
                            <button
                              className="btn btn-sm"
                              onClick={async () => {
                                const ok = await confirm({
                                  title: 'Update Stock Quantity',
                                  message: `Add +10 units to ${item.brandName} (Batch ${item.batchNo})?`,
                                  confirmLabel: 'Confirm Update',
                                  variant: 'primary',
                                });
                                if (!ok) return;
                                upsertInventoryItem({ ...item, stockQuantity: item.stockQuantity + 10 });
                              }}
                            >
                              +10
                            </button>
                          </>
                        )}
                        {canDel && (
                          <button
                            className="btn btn-sm btn-danger"
                            title="Delete item"
                            onClick={async () => {
                              const ok = await confirm({
                                title: 'Delete Inventory Item',
                                message: `Delete ${item.brandName} (${item.genericName}, Batch ${item.batchNo}) from Inventory?`,
                                confirmLabel: 'Delete Item',
                                variant: 'danger',
                              });
                              if (ok) deleteInventoryItem(item.id);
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
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
