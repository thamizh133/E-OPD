import React, { useState } from 'react';

export interface VitalsDataPoint {
  timestamp: string;
  label: string;
  source: string;
  tempF?: number;
  pulse?: number;
  spo2?: number;
  bpSys?: number;
  bpDia?: number;
}

interface Props {
  points: VitalsDataPoint[];
}

type MetricKey = 'pulse' | 'spo2' | 'tempF' | 'bpSys';

const METRICS: { key: MetricKey; label: string; unit: string; color: string; min: number; max: number }[] = [
  { key: 'pulse', label: 'Pulse', unit: 'bpm', color: '#ef4444', min: 40, max: 150 },
  { key: 'spo2', label: 'SpO2', unit: '%', color: '#0284c7', min: 80, max: 100 },
  { key: 'tempF', label: 'Temp', unit: '°F', color: '#f59e0b', min: 95, max: 105 },
  { key: 'bpSys', label: 'BP (Sys)', unit: 'mmHg', color: '#10b981', min: 70, max: 200 },
];

export const VitalsTimeSeriesChart: React.FC<Props> = ({ points }) => {
  const [activeMetrics, setActiveMetrics] = useState<MetricKey[]>(['pulse', 'spo2', 'tempF', 'bpSys']);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div style={{ padding: '18px', textAlign: 'center', color: '#64748b', fontSize: 13 }}>
        No vitals recorded yet for this patient. Add a follow-up or vitals check below to see time-series trends.
      </div>
    );
  }

  const toggleMetric = (key: MetricKey) => {
    setActiveMetrics((prev) =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter((k) => k !== key) : prev) : [...prev, key]
    );
  };

  const width = 760;
  const height = 210;
  const padX = 40;
  const padY = 22;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const getX = (idx: number) =>
    points.length === 1 ? padX + innerW / 2 : padX + (idx / (points.length - 1)) * innerW;

  const getY = (val: number, min: number, max: number) => {
    const clamped = Math.max(min, Math.min(max, val));
    const ratio = (clamped - min) / (max - min);
    return padY + innerH - ratio * innerH;
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {METRICS.map((m) => {
            const on = activeMetrics.includes(m.key);
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => toggleMetric(m.key)}
                className="btn btn-sm"
                style={{
                  borderColor: on ? m.color : 'var(--border-strong)',
                  background: on ? `${m.color}15` : '#fff',
                  color: on ? m.color : '#64748b',
                  fontWeight: 700,
                }}
              >
                <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: m.color }} />
                {m.label} ({m.unit})
              </button>
            );
          })}
        </div>
        <span style={{ fontSize: 11, color: '#64748b' }}>
          Showing {points.length} chronological reading{points.length === 1 ? '' : 's'}
        </span>
      </div>

      <div style={{ position: 'relative', overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', minWidth: 520, height: 210, display: 'block' }}>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padY + t * innerH;
            return <line key={t} x1={padX} y1={y} x2={width - padX} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />;
          })}

          {METRICS.filter((m) => activeMetrics.includes(m.key)).map((m) => {
            const validPts = points
              .map((p, idx) => ({ idx, val: p[m.key] }))
              .filter((p): p is { idx: number; val: number } => typeof p.val === 'number' && !Number.isNaN(p.val));

            if (validPts.length === 0) return null;

            const pathD = validPts
              .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(p.idx).toFixed(1)} ${getY(p.val, m.min, m.max).toFixed(1)}`)
              .join(' ');

            return (
              <g key={m.key}>
                {validPts.length > 1 && (
                  <path d={pathD} fill="none" stroke={m.color} strokeWidth={2.2} strokeLinejoin="round" />
                )}
                {validPts.map((p) => (
                  <circle
                    key={`${m.key}-${p.idx}`}
                    cx={getX(p.idx)}
                    cy={getY(p.val, m.min, m.max)}
                    r={hoveredIdx === p.idx ? 5.5 : 4}
                    fill="#ffffff"
                    stroke={m.color}
                    strokeWidth={2.2}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredIdx(p.idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                ))}
              </g>
            );
          })}

          {points.map((p, idx) => (
            <g key={idx}>
              <text
                x={getX(idx)}
                y={height - 4}
                textAnchor="middle"
                fontSize={10}
                fill="#64748b"
              >
                {p.label}
              </text>
              <rect
                x={getX(idx) - 14}
                y={padY}
                width={28}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            </g>
          ))}
        </svg>

        {hoveredIdx !== null && points[hoveredIdx] && (
          <div
            style={{
              marginTop: 6,
              padding: '6px 10px',
              background: '#0f172a',
              color: '#f8fafc',
              borderRadius: 6,
              fontSize: 11.5,
              display: 'flex',
              gap: 14,
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <strong>{new Date(points[hoveredIdx].timestamp).toLocaleString('en-IN')}</strong>
            <span style={{ color: '#94a3b8' }}>({points[hoveredIdx].source})</span>
            {points[hoveredIdx].pulse !== undefined && <span>Pulse: {points[hoveredIdx].pulse} bpm</span>}
            {points[hoveredIdx].spo2 !== undefined && <span>SpO2: {points[hoveredIdx].spo2}%</span>}
            {points[hoveredIdx].tempF !== undefined && <span>Temp: {points[hoveredIdx].tempF} °F</span>}
            {points[hoveredIdx].bpSys !== undefined && (
              <span>
                BP: {points[hoveredIdx].bpSys}/{points[hoveredIdx].bpDia ?? '—'} mmHg
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
