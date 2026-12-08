import React, { useEffect, useRef, useState } from 'react';
import { Search } from './Icons';

export interface SearchableOption {
  value: string;
  label: string;
  sublabel?: string;
  searchText?: string;
}

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  required?: boolean;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = '-- Select --',
  searchPlaceholder = 'Search...',
  disabled = false,
  required = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    } else {
      setQuery('');
    }
  }, [open]);

  const selected = options.find((o) => o.value === value);
  const q = query.trim().toLowerCase();
  const filtered = options.filter((o) => {
    if (!q) return true;
    const hay = `${o.label} ${o.sublabel || ''} ${o.searchText || ''}`.toLowerCase();
    return hay.includes(q);
  });

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          style={{
            position: 'absolute',
            opacity: 0,
            pointerEvents: 'none',
            width: 1,
            height: 1,
            bottom: 0,
            left: '50%',
          }}
        />
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '8px 10px',
          borderRadius: 6,
          border: '1px solid var(--border-strong)',
          background: disabled ? 'var(--bg-muted)' : '#ffffff',
          color: selected ? 'var(--text-primary)' : '#64748b',
          fontSize: 13.5,
          textAlign: 'left',
          cursor: disabled ? 'not-allowed' : 'pointer',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selected ? selected.label : placeholder}
        </span>
        <span style={{ flexShrink: 0, color: '#64748b', fontSize: 12, lineHeight: 1 }}>▾</span>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 60,
            background: '#ffffff',
            border: '1px solid var(--border-strong)',
            borderRadius: 8,
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.14)',
            overflow: 'hidden',
          }}
        >
          <div style={{ padding: 8, borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-muted)' }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={13}
                style={{
                  position: 'absolute',
                  left: 9,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#64748b',
                }}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpen(false);
                }}
                placeholder={searchPlaceholder}
                style={{
                  width: '100%',
                  padding: '6px 10px 6px 28px',
                  borderRadius: 6,
                  border: '1px solid var(--border-strong)',
                  background: '#ffffff',
                  fontSize: 12.5,
                }}
              />
            </div>
          </div>

          <div style={{ maxHeight: 220, overflowY: 'auto', padding: 4 }}>
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '7px 10px',
                borderRadius: 6,
                border: 'none',
                background: value === '' ? 'var(--bg-muted)' : 'transparent',
                color: '#64748b',
                fontSize: 12.5,
                cursor: 'pointer',
              }}
            >
              {placeholder}
            </button>
            {filtered.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '7px 10px',
                    borderRadius: 6,
                    border: 'none',
                    background: isSelected ? '#0f172a' : 'transparent',
                    color: isSelected ? '#ffffff' : 'var(--text-primary)',
                    fontSize: 13,
                    cursor: 'pointer',
                    display: 'block',
                  }}
                >
                  <div style={{ fontWeight: isSelected ? 700 : 500 }}>{opt.label}</div>
                  {opt.sublabel && (
                    <div
                      style={{
                        fontSize: 11.5,
                        color: isSelected ? '#cbd5e1' : 'var(--text-muted)',
                      }}
                    >
                      {opt.sublabel}
                    </div>
                  )}
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div style={{ padding: '10px 12px', fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'center' }}>
                No matching options found.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
