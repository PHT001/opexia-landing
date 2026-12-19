"use client";

import { useState } from "react";

const eur = (c: number, digits = 0) =>
  (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: digits, maximumFractionDigits: digits });

export type MonthPoint = { key: string; label: string; full: string; inEur: number; outEur: number; current?: boolean; future?: boolean };

function niceMax(v: number): number {
  if (v <= 0) return 1000; // 10 €
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= v) return k * p;
  return 10 * p;
}

/** Revenus vs dépenses, barres groupées, survol = détail du mois. */
export function CashflowChart({ data }: { data: MonthPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 240, L = 46, R = 8, T = 12, B = 28;
  const max = niceMax(Math.max(...data.map((d) => Math.max(d.inEur, d.outEur))));
  const plotW = W - L - R, plotH = H - T - B;
  const slot = plotW / data.length;
  const bw = Math.min(16, (slot - 10) / 2);
  const y = (v: number) => T + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const h = hover !== null ? data[hover] : null;

  return (
    <div className="relative">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--a-text-2)]">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--a-green)]" />Revenus</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--a-red)]" />Dépenses</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--a-green)] opacity-45" />Teinte claire : mois à venir (prévu)</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Revenus et dépenses par mois" onMouseLeave={() => setHover(null)}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--a-border)" strokeWidth={1} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize={10.5} fill="var(--a-text-3)">{eur(v)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = L + slot * i + slot / 2;
          const op = d.future ? 0.45 : 1;
          const bar = (v: number, x: number, color: string) =>
            v > 0 ? (
              <path
                d={`M${x},${y(0)} V${y(v) + Math.min(4, (v / max) * plotH)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 V${y(0)} Z`}
                fill={color}
                opacity={op}
              />
            ) : null;
          return (
            <g key={d.key}>
              {hover === i ? <rect x={L + slot * i + 2} y={T} width={slot - 4} height={plotH} rx={6} fill="var(--a-panel-2)" /> : null}
              {bar(d.inEur, cx - bw - 1, "var(--a-green)")}
              {bar(d.outEur, cx + 1, "var(--a-red)")}
              <text x={cx} y={H - 9} textAnchor="middle" fontSize={10.5} fill={d.current ? "var(--a-text)" : "var(--a-text-3)"} fontWeight={d.current ? 600 : 400}>
                {d.label}
              </text>
              <rect x={L + slot * i} y={T} width={slot} height={plotH + B} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onTouchStart={() => setHover(i)} />
            </g>
          );
        })}
      </svg>
      {h ? (
        <div
          className="pointer-events-none absolute top-8 z-10 w-[190px] rounded-xl border border-[var(--a-border)] bg-[var(--a-panel)] px-3 py-2.5 text-[12.5px] shadow-[var(--a-shadow)]"
          style={{ left: `clamp(0px, calc(${((L + slot * (hover ?? 0) + slot / 2) / W) * 100}% - 95px), calc(100% - 190px))` }}
        >
          <p className="mb-1.5 font-semibold capitalize">{h.full}{h.future ? " · prévu" : ""}</p>
          <p className="flex justify-between gap-3"><span className="text-[var(--a-text-2)]">Revenus</span><span className="tabular-nums">{eur(h.inEur, 2)}</span></p>
          <p className="flex justify-between gap-3"><span className="text-[var(--a-text-2)]">Dépenses</span><span className="tabular-nums">{eur(h.outEur, 2)}</span></p>
          <p className="mt-1 flex justify-between gap-3 border-t border-[var(--a-border)] pt-1 font-medium"><span>Marge</span><span className="tabular-nums">{eur(h.inEur - h.outEur, 2)}</span></p>
        </div>
      ) : null}
      <details className="mt-2 text-[12.5px]">
        <summary className="cursor-pointer text-[var(--a-text-3)] hover:text-[var(--a-text-2)]">Voir les chiffres</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left tabular-nums">
            <thead className="text-[var(--a-text-3)]">
              <tr><th className="py-1 font-medium">Mois</th><th className="py-1 text-right font-medium">Revenus</th><th className="py-1 text-right font-medium">Dépenses</th><th className="py-1 text-right font-medium">Marge</th></tr>
            </thead>
            <tbody className="divide-y divide-[var(--a-border)]">
              {data.map((d) => (
                <tr key={d.key}>
                  <td className="py-1 capitalize">{d.full}{d.future ? " (prévu)" : ""}</td>
                  <td className="py-1 text-right">{eur(d.inEur, 2)}</td>
                  <td className="py-1 text-right">{eur(d.outEur, 2)}</td>
                  <td className="py-1 text-right">{eur(d.inEur - d.outEur, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
