// The pain trend chart (CatViews.swift PainChart) and the History sparkline.

import type { Reading } from '../core/models'
import { dayMonth } from './format'

const DAY = 86_400_000

export function PainChart({ readings, threshold, days = 12 }: { readings: Reading[]; threshold: number; days?: number }) {
  const now = Date.now()
  const list = readings.filter((r) => !r.notScored && r.createdAt >= now - days * DAY).sort((a, b) => a.createdAt - b.createdAt)
  const W = 640, H = 220, L = 40, R = 600, T = 20, B = 200
  if (list.length === 0) return <p className="t-sub ink2">No scores in the last {days} days.</p>
  const t0 = Math.min(list[0].createdAt, now - (days - 1) * DAY), t1 = Math.max(now, list[list.length - 1].createdAt)
  const x = (t: number) => L + ((t - t0) / Math.max(t1 - t0, 1)) * (R - L)
  const y = (s: number) => B - (s / 10) * (B - T)
  const pts = list.map((r) => [x(r.createdAt), y(r.painScore), r.painScore] as const)
  const last = pts[pts.length - 1]
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-label={`Pain scores over ${days} days, newest ${last[2]} out of 10`}>
        {[0, 5, 10].map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="var(--color-line)" />
            <text x={L - 16} y={y(v) + 4} fontSize="12" fill="var(--color-ink2)" textAnchor="end">{v}</text>
          </g>
        ))}
        <line x1={L} x2={R} y1={y(threshold)} y2={y(threshold)} stroke="var(--color-pain)" strokeDasharray="4 4" opacity="0.7" />
        <text x={L + 4} y={y(threshold) - 6} fontSize="12" fill="var(--color-ink)">Vets check again at {threshold}</text>
        <polyline points={pts.map(([a, b]) => `${a},${b}`).join(' ')} fill="none" stroke="var(--color-ink2)" strokeWidth="2" strokeLinejoin="round" />
        {pts.map(([a, b, s], i) => <circle key={i} cx={a} cy={b} r="4" fill={s >= threshold ? 'var(--color-pain)' : 'var(--color-calm)'} />)}
        <text x={last[0]} y={last[1] - 12} fontSize="13" fontWeight="600" textAnchor="middle" fill="var(--color-ink)">{last[2]}</text>
        <text x={L + 10} y={B + 26} fontSize="12" fill="var(--color-ink2)">{dayMonth(t0)}</text>
        <text x={R} y={B + 26} fontSize="12" fill="var(--color-ink2)" textAnchor="end">{dayMonth(t1)}</text>
      </svg>
    </div>
  )
}

export function Sparkline({ readings, threshold, tone, days = 14 }: { readings: Reading[]; threshold: number; tone: 'calm' | 'sign' | 'pain'; days?: number }) {
  const now = Date.now()
  const list = readings.filter((r) => !r.notScored && r.createdAt >= now - days * DAY).sort((a, b) => a.createdAt - b.createdAt)
  const W = 376, H = 56, top = 4, bottom = 50
  const t0 = now - days * DAY
  const x = (t: number) => 10 + ((t - t0) / (now - t0)) * (W - 20)
  const y = (s: number) => bottom - (s / 10) * (bottom - top) * 1.4 + 14
  const pts = list.map((r) => [x(r.createdAt), Math.min(Math.max(y(r.painScore), top), bottom)] as const)
  const last = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 56 }} aria-hidden="true">
      <line x1="0" x2={W} y1={y(threshold)} y2={y(threshold)} stroke="var(--color-pain)" strokeDasharray="3 3" opacity="0.6" />
      <line x1="0" x2={W} y1={H - 1} y2={H - 1} stroke="var(--color-line)" />
      {pts.length > 1 && <polyline points={pts.map(([a, b]) => `${a},${b}`).join(' ')} fill="none" stroke="var(--color-ink2)" strokeWidth="1.6" />}
      {last && <circle cx={last[0]} cy={last[1]} r="3.5" fill={`var(--color-${tone})`} />}
    </svg>
  )
}
