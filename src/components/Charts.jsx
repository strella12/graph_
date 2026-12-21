import React from 'react';

/**
 * Clean, precision SVG donut chart tailored to the healthcare design palette.
 */
export function DonutChart({ segments, centerValue, centerLabel }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const size = 156;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;

  return (
    <div className="donut-layout">
      <div className="donut-svg-wrap">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#E7EEE9"
            strokeWidth={strokeWidth}
          />
          {total > 0 &&
            segments.map((seg) => {
              const fraction = seg.value / total;
              const dashLength = fraction * circumference;
              const offset = -cumulative * circumference;
              cumulative += fraction;
              if (seg.value === 0) return null;
              return (
                <circle
                  key={seg.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={offset}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  style={{ transition: 'stroke-dasharray 0.35s ease' }}
                >
                  <title>
                    {seg.label}: {seg.value} ({Math.round(fraction * 100)}%)
                  </title>
                </circle>
              );
            })}
        </svg>
        <div className="donut-center">
          <div className="donut-center-val">{centerValue}</div>
          <div className="donut-center-label">{centerLabel}</div>
        </div>
      </div>

      <div className="chart-legend">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div className="legend-row" key={seg.label}>
              <div className="legend-left">
                <span className="legend-dot" style={{ backgroundColor: seg.color }} />
                <span>{seg.label}</span>
              </div>
              <div className="legend-right">
                {seg.value}
                <span className="legend-pct">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Clean horizontal stacked bar chart for unit / shift distribution.
 */
export function HorizontalStackedBarChart({ items, series }) {
  const maxTotal = Math.max(
    1,
    ...items.map((item) => series.reduce((sum, s) => sum + (item.values[s.key] || 0), 0))
  );

  return (
    <div className="chart-container">
      <div className="hbar-list">
        {items.map((item) => {
          const itemTotal = series.reduce((sum, s) => sum + (item.values[s.key] || 0), 0);
          return (
            <div className="hbar-item" key={item.label}>
              <div className="hbar-header">
                <span className="hbar-label">{item.label}</span>
                <span className="hbar-meta">{item.meta || `${itemTotal} posisi`}</span>
              </div>
              <div className="hbar-track">
                {series.map((s) => {
                  const val = item.values[s.key] || 0;
                  const widthPct = (val / maxTotal) * 100;
                  if (val === 0) return null;
                  return (
                    <div
                      key={s.key}
                      className="hbar-fill"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: s.color,
                      }}
                      title={`${item.label} — ${s.label}: ${val}`}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {series.length > 1 && (
        <div className="bar-legend-inline">
          {series.map((s) => (
            <span key={s.key}>
              <i className="bar-legend-box" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
