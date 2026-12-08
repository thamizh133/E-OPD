import React, { useState } from 'react';
import { Plus, Trash2 } from './Icons';
import { DEFAULT_DISEASE_HISTORY_TEMPLATE } from '../data/seed';
import { DiseaseHistoryEntry } from '../types/eopd';

interface DiseaseHistoryEditorProps {
  value: DiseaseHistoryEntry[];
  onChange: (next: DiseaseHistoryEntry[]) => void;
  disabled?: boolean;
}

const DEFAULT_NAMES = new Set(DEFAULT_DISEASE_HISTORY_TEMPLATE.map((d) => d.disease.toLowerCase()));

export const DiseaseHistoryEditor: React.FC<DiseaseHistoryEditorProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  const [customName, setCustomName] = useState('');

  const toggleCondition = (diseaseName: string) => {
    if (disabled) return;
    const exists = value.some((item) => item.disease.toLowerCase() === diseaseName.toLowerCase());
    if (exists) {
      onChange(
        value.map((item) =>
          item.disease.toLowerCase() === diseaseName.toLowerCase()
            ? { ...item, active: !item.active }
            : item
        )
      );
    } else {
      onChange([...value, { disease: diseaseName, active: true, medications: '' }]);
    }
  };

  const addCustomCondition = () => {
    const trimmed = customName.trim();
    if (disabled || !trimmed) return;
    const exists = value.some((item) => item.disease.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      onChange(
        value.map((item) =>
          item.disease.toLowerCase() === trimmed.toLowerCase() ? { ...item, active: true } : item
        )
      );
    } else {
      onChange([...value, { disease: trimmed, active: true, medications: '' }]);
    }
    setCustomName('');
  };

  const activeItems = value.filter((d) => d.active);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <strong style={{ fontSize: 13.5 }}>Disease History &amp; Medications</strong>
        <span className="badge">{activeItems.length} Selected</span>
      </div>

      {/* Quick-Toggle Condition Chips */}
      <div className="filter-pills" style={{ marginBottom: 0 }}>
        {value.map((row) => (
          <button
            key={row.disease}
            type="button"
            disabled={disabled}
            className={`pill-btn ${row.active ? 'active' : ''}`}
            onClick={() => toggleCondition(row.disease)}
          >
            {row.active ? `✓ ${row.disease}` : `+ ${row.disease}`}
          </button>
        ))}
      </div>

      {/* Add Custom Condition */}
      {!disabled && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomCondition();
              }
            }}
            placeholder="Other / custom condition (e.g. Thyroid, CKD, Migraine)"
            style={{
              flex: '1 1 240px',
              maxWidth: 380,
              padding: '6px 10px',
              border: '1px solid var(--border-strong)',
              borderRadius: 6,
              fontSize: 13,
            }}
          />
          <button type="button" className="btn btn-sm" onClick={addCustomCondition}>
            <Plus size={13} /> Add Condition
          </button>
        </div>
      )}

      {/* Medication Cards ONLY for Selected Conditions */}
      {activeItems.length === 0 ? (
        <div
          style={{
            background: 'var(--bg-muted)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 8,
            padding: '10px 12px',
            fontSize: 12.5,
            color: 'var(--text-muted)',
          }}
        >
          No conditions selected. Click any condition chip above or add a custom condition to enter medications.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
          {activeItems.map((row) => {
            const isCustom = !DEFAULT_NAMES.has(row.disease.toLowerCase());
            return (
              <div
                key={`active-dh-${row.disease}`}
                style={{
                  background: 'var(--bg-muted)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 8,
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: 13 }}>{row.disease}</strong>
                    {isCustom && <span className="badge">Custom</span>}
                  </div>
                  {!disabled && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      title="Remove condition"
                      onClick={() => {
                        if (isCustom) {
                          onChange(value.filter((it) => it.disease !== row.disease));
                        } else {
                          toggleCondition(row.disease);
                        }
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
                <input
                  disabled={disabled}
                  value={row.medications}
                  onChange={(e) =>
                    onChange(
                      value.map((it) =>
                        it.disease === row.disease ? { ...it, medications: e.target.value } : it
                      )
                    )
                  }
                  placeholder={`Medications for ${row.disease} (e.g. dosage / name)`}
                  style={{
                    width: '100%',
                    padding: '6px 9px',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 6,
                    fontSize: 12.5,
                    background: '#ffffff',
                  }}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
