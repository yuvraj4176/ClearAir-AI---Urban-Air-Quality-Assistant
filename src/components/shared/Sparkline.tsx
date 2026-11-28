import { memo } from 'react';
import { buildSparklineGeometry } from './uiHelpers';

interface SparklineProps {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
  label?: string;
}

/**
 * Native SVG sparkline renderer with an accessible screen-reader summary twin.
 */
export const Sparkline = memo(function Sparkline({
  values,
  color = '#10b981',
  width = 160,
  height = 36,
  label = 'Trend sparkline',
}: SparklineProps) {
  if (!values || values.length === 0) {
    return <span className="text-xs text-slate-400">No telemetry data</span>;
  }

  const { min, max, points, path } = buildSparklineGeometry(values, width, height);

  return (
    <div className="relative inline-flex items-center">
      <span className="sr-only">
        {label}: values ranging from {min} to {max}, latest reading {values[values.length - 1]}
      </span>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        role="presentation"
        className="overflow-visible"
        style={{ width: `${width}px`, height: `${height}px` }}
      >
        <path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={i === points.length - 1 ? 3 : 2} fill={color} />
        ))}
      </svg>
    </div>
  );
});
