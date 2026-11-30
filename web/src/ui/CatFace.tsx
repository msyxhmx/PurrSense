// The drawn cat face: a line-for-line port of design/web/tools/catface.py, itself a port of
// ios/PurrSense/Design/CatFace.swift. Every score 0-2 moves a part of the face.

import { useId } from 'react'
import type { Grimace } from '../core/models'

const INK = '#2A211B'
export type Coat = 'orange' | 'grey_white' | 'tuxedo' | 'siamese' | 'calico' | 'grey'
const COATS: Record<Coat, [string, string, 'tabby' | 'tuxedo' | 'points' | 'calico']> = {
  orange: ['#EFA863', '#C4702B', 'tabby'],
  grey_white: ['#8B9196', '#FAF5EE', 'tuxedo'],
  tuxedo: ['#4A4542', '#FAF5EE', 'tuxedo'],
  siamese: ['#F0E2CF', '#6B4A36', 'points'],
  calico: ['#F8EEE2', '#D98743', 'calico'],
  grey: ['#B9BCBE', '#83888B', 'tabby'],
}

/** The coat drawn for a cat: the sample cats have their own, others are guessed from the description. */
export function coatFor(catId?: string | null, appearance = ''): Coat {
  if (catId === 'oyen') return 'orange'
  if (catId === 'kopi') return 'grey_white'
  if (catId === 'mochi') return 'siamese'
  const a = appearance.toLowerCase()
  if (a.includes('siamese') || a.includes('point')) return 'siamese'
  if (a.includes('calico') || a.includes('tortoise')) return 'calico'
  if (a.includes('tuxedo') || (a.includes('black') && a.includes('white'))) return 'tuxedo'
  if (a.includes('grey') || a.includes('gray')) return a.includes('white') ? 'grey_white' : 'grey'
  return 'orange'
}

const mix = (a: number, b: number, s: number) => a + ((b - a) * Math.min(Math.max(s, 0), 2)) / 2
const f = (v: number) => {
  const s = v.toFixed(2)
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s
}

export function CatFace({ g, coat = 'orange', className, title }: { g: Grimace; coat?: Coat; className?: string; title?: string }) {
  const uid = useId().replace(/:/g, '')
  const [fur, marks, pattern] = COATS[coat]
  const { ears, eyes, muzzle, whiskers, head } = g
  const stroke = { stroke: INK, strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const drop = mix(0, 20, head)
  const bodyFill = pattern === 'points' ? fur : pattern === 'calico' ? marks : fur
  const headD = 'M100 58 C146 58 168 84 168 114 C168 146 138 164 100 164 C62 164 32 146 32 114 C32 84 54 58 100 58 Z'
  const sides = [-1, 1]

  const earPaths = sides.map((side) => {
    const pt = (dx: number, y: number): [number, number] => [100 + side * dx, y]
    const tip = pt(mix(50, 84, ears), mix(20, 62, ears))
    const outer = pt(62, 92), inner = pt(16, 62)
    const c1 = pt(mix(62, 80, ears), mix(52, 78, ears))
    const c2 = pt(mix(30, 46, ears), mix(32, 52, ears))
    const earFill = pattern === 'points' || (pattern === 'calico' && side > 0) ? marks : fur
    const mid: [number, number] = [(outer[0] + inner[0]) / 2, (outer[1] + inner[1]) / 2]
    const toward = (p: [number, number], k: number) => [mid[0] + (p[0] - mid[0]) * k, mid[1] + (p[1] - mid[1]) * k]
    const a = toward(outer, 0.5), b = toward(tip, 0.72), c = toward(inner, 0.5)
    return (
      <g key={side}>
        <path d={`M${f(outer[0])} ${f(outer[1])} Q${f(c1[0])} ${f(c1[1])} ${f(tip[0])} ${f(tip[1])} Q${f(c2[0])} ${f(c2[1])} ${f(inner[0])} ${f(inner[1])}`} fill={earFill} {...stroke} />
        <path d={`M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])} L${f(c[0])} ${f(c[1])} Z`} fill="#E9A99A" fillOpacity={pattern === 'points' ? 0.5 : 0.8} />
      </g>
    )
  })

  const inside: React.ReactNode[] = []
  if (pattern === 'tabby') {
    for (const [x, h] of [[84, 20], [100, 26], [116, 20]]) {
      inside.push(<path key={`t${x}`} d={`M${x} 60 L${f(100 + (x - 100) * 0.7)} ${60 + h}`} stroke={marks} strokeWidth={6} strokeLinecap="round" />)
    }
    for (const side of sides) for (const y of [112, 126]) {
      inside.push(<path key={`c${side}${y}`} d={`M${100 + side * 70} ${y} L${100 + side * 52} ${y + 2}`} stroke={marks} strokeWidth={4} strokeLinecap="round" />)
    }
  } else if (pattern === 'tuxedo') {
    inside.push(<path key="tx" d="M100 84 Q116 132 152 172 L48 172 Q84 132 100 84 Z" fill={marks} />)
  } else if (pattern === 'calico') {
    inside.push(<ellipse key="c1" cx={142} cy={76} rx={38} ry={32} fill={marks} />)
    inside.push(<ellipse key="c2" cx={42} cy={86} rx={24} ry={24} fill="#5A504A" />)
  } else {
    inside.push(<ellipse key="p" cx={100} cy={130} rx={34} ry={34} fill={marks} fillOpacity={0.75} />)
  }

  const dark = pattern === 'tuxedo'
  const eyeEls = sides.map((side) => {
    const cx = 100 + side * 28, cy = 106
    const h = mix(12, 2, eyes), w = 14
    const eye = `M${f(cx - w)} ${f(cy - side)} Q${f(cx)} ${f(cy - h * 1.9)} ${f(cx + w)} ${f(cy + side)} Q${f(cx)} ${f(cy + h * 1.7)} ${f(cx - w)} ${f(cy - side)} Z`
    const cid = `${uid}e${side + 1}`
    return (
      <g key={side}>
        <clipPath id={cid}><path d={eye} /></clipPath>
        <path d={eye} fill="#E9D36A" />
        <g clipPath={`url(#${cid})`}>
          <ellipse cx={cx} cy={cy} rx={5} ry={12} fill={INK} />
          {eyes < 1.4 && <ellipse cx={cx - 1} cy={cy - 5} rx={2} ry={2} fill="#FFFFFF" />}
        </g>
        <path d={eye} fill="none" {...stroke} stroke={dark ? '#171210' : INK} />
      </g>
    )
  })

  const mw = mix(22, 30, muzzle), mh = mix(17, 10, muzzle)
  const [light, lop] = pattern === 'points' ? ['#8A6750', 1] : ['#FFFFFF', pattern === 'tuxedo' ? 1 : 0.6]
  const wcol = pattern === 'tuxedo' ? '#8B837B' : INK

  return (
    <svg className={className} viewBox="0 0 200 200" role="img" aria-label={title ?? 'Drawing of the cat face'}>
      <clipPath id={`${uid}frame`}><rect width="200" height="200" /></clipPath>
      <clipPath id={`${uid}h`}><path d={headD} /></clipPath>
      <g clipPath={`url(#${uid}frame)`}>
        <path d="M36 204 C44 140 156 140 164 204" fill={bodyFill} {...stroke} />
        {pattern === 'tuxedo' && <ellipse cx={100} cy={190} rx={20} ry={30} fill={marks} />}
        <g transform={`translate(0 ${f(drop)})`}>
          {earPaths}
          <path d={headD} fill={fur} />
          <g clipPath={`url(#${uid}h)`}>{inside}</g>
          <path d={headD} fill="none" {...stroke} />
          {eyeEls}
          {sides.map((side) => (
            <ellipse key={`m${side}`} cx={f(100 + side * mw * 0.62)} cy={138} rx={f(mw * 0.76)} ry={f(mh)} fill={light as string} fillOpacity={lop as number} />
          ))}
          <path d="M91 122 Q100 118 109 122 Q107 130 100 132 Q93 130 91 122 Z" fill="#C8695A" />
          {sides.map((side) => (
            <path key={`mo${side}`} d={`M100 132 L100 138 Q${100 + side * 10} ${f(mix(152, 140, muzzle))} ${f(100 + side * mix(16, 22, muzzle))} ${f(mix(140, 142, muzzle))}`} fill="none" {...stroke} />
          ))}
          {sides.flatMap((side) => [-6, 0, 6].map((dy, i) => {
            const sx = 100 + side * 30, sy = 136 + dy * 0.7
            const spread = [mix(-4, -6, whiskers), mix(8, 0, whiskers), mix(20, 6, whiskers)][i]
            const ex = 100 + side * mix(88, 92, whiskers), ey = 136 + spread + mix(8, -10, whiskers)
            const bow = mix(-12, 0, whiskers)
            return <path key={`w${side}${i}`} d={`M${f(sx)} ${f(sy)} Q${f((sx + ex) / 2)} ${f((sy + ey) / 2 + bow)} ${f(ex)} ${f(ey)}`} fill="none" stroke={wcol} strokeWidth={2.4} strokeLinecap="round" />
          }))}
        </g>
      </g>
    </svg>
  )
}
