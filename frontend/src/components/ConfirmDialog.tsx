import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { CenterModal } from './CenterModal';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger';
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export const useConfirm = (): ConfirmFn => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider');
  return ctx;
};

export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [pending, setPending] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    if (resolverRef.current) {
      resolverRef.current(false);
    }
    setPending(options);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const closeWith = (result: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setPending(null);
    if (resolve) resolve(result);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <CenterModal
        open={Boolean(pending)}
        title={pending?.title || 'Confirm Action'}
        badge={
          pending?.variant === 'danger' ? (
            <span className="badge flow-badge-ALERT">Confirmation Required</span>
          ) : (
            <span className="badge">Confirmation</span>
          )
        }
        maxWidth={460}
        onClose={() => closeWith(false)}
      >
        {pending && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              {pending.message}
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-sm" onClick={() => closeWith(false)}>
                {pending.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${pending.variant === 'danger' ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => closeWith(true)}
              >
                {pending.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        )}
      </CenterModal>
    </ConfirmContext.Provider>
  );
};
