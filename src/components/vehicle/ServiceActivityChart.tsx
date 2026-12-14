import React from "react";
import { TrendingUp } from "lucide-react";

interface ActivityPoint {
  label: string;
  value: number;
}

interface ServiceActivityChartProps {
  points?: ActivityPoint[];
  verifiedRate?: number;
}

const DEFAULT_POINTS: ActivityPoint[] = [
  { label: "Oca", value: 24 },
  { label: "Şub", value: 42 },
  { label: "Mar", value: 38 },
  { label: "Nis", value: 64 },
  { label: "May", value: 58 },
  { label: "Haz", value: 82 },
];

export function ServiceActivityChart({
  points = DEFAULT_POINTS,
  verifiedRate = 100,
}: ServiceActivityChartProps) {
  const safePoints = points.length >= 2 ? points : DEFAULT_POINTS;
  const maxVal = Math.max(...safePoints.map((p) => p.value), 10);
  const width = 480;
  const height = 150;
  const padX = 24;
  const padTop = 20;
  const padBottom = 22;
  const usableW = width - padX * 2;
  const usableH = height - padTop - padBottom;

  const coords = safePoints.map((p, idx) => {
    const x = padX + (idx / (safePoints.length - 1)) * usableW;
    const y = padTop + usableH - (p.value / maxVal) * usableH;
    return { x, y, label: p.label };
  });

  const linePath = coords
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = coords[i - 1];
      const cx = (prev.x + pt.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    })
    .join(" ");

  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${
    height - padBottom
  } L ${coords[0].x} ${height - padBottom} Z`;

  return (
    <div className="serviq-card rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-navy">
            Servis Aktivitesi
          </h2>
          <p className="text-xs font-medium text-slate-muted">
            Fotoğraf kanıtlı bakım yoğunluğu
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-digital-green/15 px-3 py-1 text-xs font-extrabold text-navy">
          <TrendingUp className="h-3.5 w-3.5 text-digital-green" />%{verifiedRate}{" "}
          Doğrulandı
        </span>
      </div>

      <div className="mt-4">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-40 w-full overflow-visible"
          role="img"
          aria-label="Servis aktivitesi grafiği"
        >
          <defs>
            <linearGradient id="serviqAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2457E6" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#2457E6" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal guide lines */}
          {[0.25, 0.55, 0.85].map((ratio) => {
            const y = padTop + usableH * ratio;
            return (
              <line
                key={ratio}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="4 4"
              />
            );
          })}

          <path d={areaPath} fill="url(#serviqAreaGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="#2457E6"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          {coords.map((pt) => (
            <g key={pt.label}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="5"
                fill="#FFFFFF"
                stroke="#2457E6"
                strokeWidth="3"
              />
              <text
                x={pt.x}
                y={height - 4}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#64748B"
              >
                {pt.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
