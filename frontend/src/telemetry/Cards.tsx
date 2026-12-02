/* Содержимое 9 карточек. hk — индекс точки под курсором (общий для всех графиков по дистанции). */
import type { CSSProperties } from 'react'
import type { CardType } from './layout'
import type { Demo } from './model'
import type { telT } from './strings'

type L = (typeof telT)['ru']
const tick: CSSProperties = { position: 'absolute', fontSize: 11, color: 'var(--text3)' }
const nss = { vectorEffect: 'non-scaling-stroke' } as const

/** Левый отступ области графика — нужен, чтобы перевести X курсора в индекс точки. */
export const PLOT_LEFT: Partial<Record<CardType, number>> = { speed: 36, inputs: 64, gear: 30, delta: 52 }

function Cursor({ hk, N, h = 300 }: { hk: number | null; N: number; h?: number }) {
  const x = hk == null ? 0 : (hk * 1000) / (N - 1)
  return <line x1={x} y1="0" x2={x} y2={h} stroke="#F2F2F0" strokeOpacity={hk == null ? 0 : 0.7} {...nss} />
}

export function reading(id: CardType, D: Demo, hk: number | null, L: L) {
  if (hk == null) return ''
  const [a, b] = [D.pa.code, D.pb.code]
  if (id === 'speed') return `${a} ${Math.round(D.kA[hk])} · ${b} ${Math.round(D.kB[hk])} ${L.kmh}`
  if (id === 'inputs') return `${a} ${D.TA[hk]}% · ${b} ${D.TB[hk]}%`
  if (id === 'gear') return `${a} ${D.GA[hk]} · ${b} ${D.GB[hk]}`
  if (id === 'delta') { const v = D.delta[hk]; return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(3) + ' s' }
  return ''
}

export function CardBody({ id, D, hk, L }: { id: CardType; D: Demo; hk: number | null; L: L }) {
  const svg = { width: '100%', height: '100%' } as const
  const A = D.pa.color, B = D.pb.color
  switch (id) {
    case 'speed':
      return (
        <div style={{ position: 'absolute', inset: '18px 14px 26px 36px' }}>
          <svg aria-hidden="true" viewBox="0 0 1000 300" preserveAspectRatio="none" style={{ ...svg, overflow: 'visible' }}>
            <path d="M0 0H1000M0 100H1000M0 200H1000M0 300H1000" stroke="#1C1C1F" {...nss} />
            <path d={D.spA} fill="none" stroke={A} strokeWidth="1.8" {...nss} />
            <path d={D.spB} fill="none" stroke={B} strokeWidth="1.8" strokeDasharray="6 4" {...nss} />
            <Cursor hk={hk} N={D.N} />
          </svg>
          <span style={{ ...tick, left: -30, top: -6 }}>{D.vTop}</span><span style={{ ...tick, left: -30, bottom: -6 }}>{D.vBot}</span>
          {D.turns.map((t) => <span key={t.l} style={{ ...tick, bottom: -20, left: t.x, transform: 'translateX(-50%)', color: 'var(--text3)' }}>{t.l}</span>)}
        </div>
      )
    case 'inputs':
      return (
        <div style={{ position: 'absolute', inset: '14px 14px 14px 64px' }}>
          <svg aria-hidden="true" viewBox="0 0 1000 300" preserveAspectRatio="none" style={svg}>
            <path d="M0 10H1000M0 150H1000M0 200H1000M0 250H1000" stroke="#1C1C1F" {...nss} />
            <path d={D.thA} fill="none" stroke={A} strokeWidth="1.6" {...nss} />
            <path d={D.thB} fill="none" stroke={B} strokeWidth="1.6" strokeDasharray="6 4" {...nss} />
            <path d={D.brA} fill={A} fillOpacity=".75" /><path d={D.brB} fill={B} fillOpacity=".75" />
            <Cursor hk={hk} N={D.N} />
          </svg>
          <span style={{ ...tick, left: -54, top: 0 }}>{L.thr}</span>
          <span style={{ ...tick, left: -54, top: '48%' }}>{L.brk}</span>
          <span style={{ ...tick, left: -54, top: '58%' }}>{D.pa.code}</span><span style={{ ...tick, left: -54, top: '75%' }}>{D.pb.code}</span>
        </div>
      )
    case 'gear':
      return (
        <div style={{ position: 'absolute', inset: '14px 14px 14px 30px' }}>
          <svg aria-hidden="true" viewBox="0 0 1000 300" preserveAspectRatio="none" style={svg}>
            <path d="M0 20H1000M0 160H1000M0 300H1000" stroke="#1C1C1F" {...nss} />
            <path d={D.grA} fill="none" stroke={A} strokeWidth="1.6" {...nss} />
            <path d={D.grB} fill="none" stroke={B} strokeWidth="1.6" strokeDasharray="6 4" {...nss} />
            <Cursor hk={hk} N={D.N} />
          </svg>
          <span style={{ ...tick, left: -22, top: 0 }}>8</span><span style={{ ...tick, left: -22, bottom: -4 }}>1</span>
        </div>
      )
    case 'delta':
      return (
        <div style={{ position: 'absolute', inset: '14px 14px 14px 52px' }}>
          <svg aria-hidden="true" viewBox="0 0 1000 200" preserveAspectRatio="none" style={svg}>
            <path d={D.dlArea} fill={A} fillOpacity=".12" />
            <path d="M0 100H1000" stroke="#3A3B40" {...nss} />
            <path d={D.dl} fill="none" stroke="#F2F2F0" strokeWidth="1.6" {...nss} />
            <Cursor hk={hk} N={D.N} h={200} />
          </svg>
          <span style={{ ...tick, left: -46, top: 0 }}>+{D.dlMax}</span><span style={{ ...tick, left: -46, top: 'calc(50% - 7px)' }}>0.000</span><span style={{ ...tick, left: -46, bottom: 0 }}>−{D.dlMax}</span>
          <span style={{ position: 'absolute', right: 0, top: 0, fontSize: 12, color: 'var(--text3)' }}>↑ {D.pa.code} {L.ahead}</span>
        </div>
      )
    case 'map': {
      const p = hk == null ? null : D.S[hk]
      return (
        <div style={{ position: 'absolute', inset: '10px 14px 34px 14px' }}>
          <svg aria-hidden="true" viewBox="0 0 960 580" preserveAspectRatio="xMidYMid meet" style={svg}>
            <path d={D.track} fill="none" stroke="#1C1C1F" strokeWidth="30" strokeLinejoin="round" />
            <path d={D.domA} fill="none" stroke={A} strokeWidth="12" />
            <path d={D.domB} fill="none" stroke={B} strokeWidth="12" />
            <path d={D.domB} fill="none" stroke="#0F1012" strokeWidth="2" strokeDasharray="6 6" />
            {p && <circle cx={p[0]} cy={p[1]} r="12" fill="#F2F2F0" fillOpacity=".7" stroke="#0F1012" strokeWidth="4" />}
          </svg>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: -26, display: 'flex', gap: 18, fontSize: 12, color: 'var(--text3)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 4, background: A }} />{D.pa.code} {D.domAn}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 4, background: `repeating-linear-gradient(90deg,${B} 0 5px,#0F1012 5px 7px)` }} />{D.pb.code} {D.domBn}</span>
            <span style={{ marginLeft: 'auto' }}>{L.minis}</span>
          </div>
        </div>
      )
    }
    case 'sectors':
      return (
        <div style={{ position: 'absolute', inset: 0, overflow: 'auto', padding: '10px 16px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead><tr style={{ fontSize: 12, color: 'var(--text3)' }}>
              <th scope="col" style={{ textAlign: 'left', fontWeight: 500, padding: '6px 0' }} />
              {['S1', 'S2', 'S3', L.lap].map((h) => <th key={h} scope="col" style={{ textAlign: 'right', fontWeight: 500 }}>{h}</th>)}
            </tr></thead>
            <tbody>
              {D.sec.map((r) => (
                <tr key={r.n} style={{ borderTop: '1px solid var(--line)' }}>
                  <th scope="row" className="w" style={{ textAlign: 'left', padding: '12px 0', fontWeight: 600, fontSize: 14 }}><span style={{ display: 'inline-block', width: 3, height: 14, background: r.c, marginRight: 10, verticalAlign: -2 }} />{r.n}</th>
                  {r.s.map((v, i) => <td key={i} style={{ textAlign: 'right', color: r.cs[i], fontWeight: r.ws[i] }}>{v}</td>)}
                  <td style={{ textAlign: 'right', color: r.cl, fontWeight: 500 }}>{r.lap}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--text3)' }}><span style={{ color: '#B36BFF' }}>■</span> {L.fastest}</p>
        </div>
      )
    case 'laps':
      return (
        <div style={{ position: 'absolute', inset: '16px 14px 26px 46px' }}>
          <svg aria-hidden="true" viewBox="0 0 1000 300" preserveAspectRatio="none" style={{ ...svg, overflow: 'visible' }}>
            <path d="M0 0H1000M0 150H1000M0 300H1000" stroke="#1C1C1F" {...nss} />
            <path d={D.lpA} fill="none" stroke={A} strokeWidth="1.6" {...nss} />
            <path d={D.lpB} fill="none" stroke={B} strokeWidth="1.6" strokeDasharray="6 4" {...nss} />
            <path d={D.pits} stroke="#8E8E8A" strokeWidth="1" strokeDasharray="2 3" {...nss} />
          </svg>
          <span style={{ ...tick, left: -42, top: -6 }}>{D.lpTop}</span><span style={{ ...tick, left: -42, bottom: -6 }}>{D.lpBot}</span>
          <span style={{ ...tick, left: 0, bottom: -20, color: 'var(--text3)' }}>{L.lapN} 1</span><span style={{ ...tick, right: 0, bottom: -20, color: 'var(--text3)' }}>{D.nLaps}</span>
          <span style={{ ...tick, left: '50%', bottom: -20, transform: 'translateX(-50%)', color: 'var(--text3)' }}>{L.pit}</span>
        </div>
      )
    case 'tyres':
      return (
        <div style={{ position: 'absolute', inset: '16px 16px 28px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 18 }}>
          {D.stints.map((s) => (
            <div key={s.n} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="w" style={{ width: 40, fontWeight: 600, fontSize: 13 }}>{s.n}</span>
              <div style={{ flex: 1, display: 'flex', gap: 3, height: 26 }}>
                {s.parts.map((p, i) => <span key={i} style={{ flex: p.f, background: p.c, color: '#0A0A0B', fontSize: 12, fontWeight: 500, display: 'flex', alignItems: 'center', paddingLeft: 8, whiteSpace: 'nowrap', overflow: 'hidden' }}>{p.label}</span>)}
              </div>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: 52, fontSize: 11, color: 'var(--text3)' }}><span>{L.lapN} 1</span><span>{D.nLaps}</span></div>
        </div>
      )
    case 'kpi': {
      const k = D.kpi, g = Math.abs(k.gap).toFixed(3)
      const rows: [string, string, string][] = [
        [L.kpi[0], k.lapA, k.lapB], [L.kpi[1], `${k.topA} ${L.kmh}`, `${k.topB} ${L.kmh}`], [L.kpi[2], k.fullA + '%', k.fullB + '%'],
        [L.kpi[3], (k.gap >= 0 ? '−' : '+') + g, (k.gap >= 0 ? '+' : '−') + g],
      ]
      return (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', alignContent: 'center' }}>
          {rows.map(([l, a, b]) => (
            <div key={l} style={{ padding: '10px 20px', borderLeft: '1px solid #18181B' }}>
              <div style={{ fontSize: 12, color: 'var(--text3)' }}>{l}</div>
              <div className="w" style={{ marginTop: 6, fontWeight: 600, fontSize: 24, lineHeight: 1.1, letterSpacing: '-.02em' }}>{a}</div>
              <div style={{ fontSize: 12, color: 'var(--text3)' }}>{D.pb.code} {b}</div>
            </div>
          ))}
        </div>
      )
    }
  }
}
