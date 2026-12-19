import React, { useEffect } from 'react';
import { X } from './Icons';

interface CenterModalProps {
  open: boolean;
  title: string;
  badge?: React.ReactNode;
  maxWidth?: number;
  printable?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Centered dialog modal used by all Edit flows and View/Print previews across pages
 * so overlays stay centered in the viewport regardless of table or page scroll position.
 */
export const CenterModal: React.FC<CenterModalProps> = ({
  open,
  title,
  badge,
  maxWidth = 760,
  printable = false,
  onClose,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={`center-modal-backdrop ${printable ? 'printable-modal' : 'no-print'}`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="center-modal-panel"
        style={{ width: `min(${maxWidth}px, 100%)` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="center-modal-header no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 16 }}>{title}</strong>
            {badge}
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>
        <div className="center-modal-body">{children}</div>
      </div>
    </div>
  );
};
