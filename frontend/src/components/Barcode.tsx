import React from 'react';

export const Barcode: React.FC<{ value: string }> = ({ value }) => {
  const chars = value.split('');
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
      <div className="barcode-bars" aria-label={`Barcode ${value}`}>
        {chars.map((ch, idx) => {
          const code = ch.charCodeAt(0);
          const w1 = (code % 3) + 1;
          const w2 = ((code >> 1) % 2) + 1;
          return (
            <React.Fragment key={`${ch}-${idx}`}>
              <span style={{ width: w1, height: '100%', background: '#0f172a', display: 'inline-block' }} />
              <span style={{ width: w2, height: '100%', background: 'transparent', display: 'inline-block' }} />
            </React.Fragment>
          );
        })}
      </div>
      <span style={{ fontSize: 10, fontFamily: 'monospace', letterSpacing: 1.5 }}>{value}</span>
    </div>
  );
};
