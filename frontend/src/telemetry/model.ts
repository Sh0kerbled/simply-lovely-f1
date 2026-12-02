/* ДЕМО-данные для доски телеметрии: модель круга на условной трассе (не реальная сессия).
   Когда появится API (M2), карточки получат те же поля из FastF1: Distance, Speed, Throttle, Brake, nGear, X/Y. */

export interface Demo {
  N: number
  S: [number, number][] // точки трассы (для карты и курсора)
  kA: number[]; kB: number[]; TA: number[]; TB: number[]; GA: number[]; GB: number[]; delta: number[]
  spA: string; spB: string; thA: string; thB: string; brA: string; brB: string; grA: string; grB: string
  dl: string; dlArea: string; dlMax: string
  turns: { l: string; x: string }[]
  track: string; domA: string; domB: string; domAn: string; domBn: string
  sec: { n: string; c: string; s: string[]; cs: string[]; ws: number[]; lap: string; cl: string }[]
  lpA: string; lpB: string; pits: string; lpTop: string; lpBot: string
  stints: { n: string; parts: { f: number; label: string; c: string }[] }[]
  kpi: { lapA: string; lapB: string; topA: number; topB: number; fullA: number; fullB: number; gap: number }
}

export const fmtLap = (t: number) => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(3).padStart(6, '0') }

/** Условная трасса (не реальная геометрия): N равномерно расставленных точек. Общая для телеметрии и повторов. */
export function trackPoints(N: number): [number, number][] {
  const CP = [[150, 430], [130, 250], [170, 140], [280, 100], [430, 130], [520, 90], [650, 70], [770, 110], [780, 200], [660, 240], [600, 300], [680, 350], [800, 330], [850, 420], [790, 490], [640, 500], [470, 470], [320, 510], [200, 500]]
  // сглаживание Чайкина ×3
  let pts = CP
  for (let r = 0; r < 3; r++) {
    const o: number[][] = []
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length]
      o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75])
    }
    pts = o
  }
  const n = pts.length, cum = [0]
  for (let i = 1; i <= n; i++) { const a = pts[i - 1], b = pts[i % n]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])) }
  const S: [number, number][] = []
  let j = 0
  for (let k = 0; k < N; k++) {
    const dd = (k * cum[n]) / N
    while (cum[j + 1] < dd) j++
    const t = (dd - cum[j]) / (cum[j + 1] - cum[j] || 1), a = pts[j], b = pts[(j + 1) % n]
    S.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  }
  return S
}

export function makeDemo(): Demo {
  const N = 300, S = trackPoints(N)
  const LEN = 5380, ds = LEN / N, w = 4
  // скорость: предел по кривизне + разгон 11 м/с² и торможение 44 м/с²
  const sim = (grip: (k: number) => number, top: number) => {
    const V: number[] = []
    for (let k = 0; k < N; k++) {
      const A = S[(k - w + N) % N], B = S[k], C = S[(k + w) % N]
      let d = Math.atan2(C[1] - B[1], C[0] - B[0]) - Math.atan2(B[1] - A[1], B[0] - A[0])
      while (d > Math.PI) d -= 2 * Math.PI
      while (d < -Math.PI) d += 2 * Math.PI
      V.push(Math.min(top, Math.sqrt((grip(k) * (w * ds)) / Math.max(Math.abs(d), 1e-4))))
    }
    for (let r = 0; r < 2; r++) {
      for (let k = N - 1; k >= 0; k--) V[k] = Math.min(V[k], Math.sqrt(V[(k + 1) % N] ** 2 + 2 * 44 * ds))
      for (let k = 0; k < N; k++) V[k] = Math.min(V[k], Math.sqrt(V[(k - 1 + N) % N] ** 2 + 2 * 11 * ds))
    }
    return V
  }
  const VA = sim(() => 41, 90.5), VB = sim((k) => 41 * (1 + 0.035 * Math.sin((k / N) * Math.PI * 6 + 1.2)), 91.2)
  const cumT = (V: number[]) => { const t = [0]; for (let k = 1; k < N; k++) t.push(t[k - 1] + ds / V[k - 1]); t.push(t[N - 1] + ds / V[N - 1]); return t }
  const tA = cumT(VA), tB = cumT(VB)
  const X = (k: number) => ((k * 1000) / (N - 1)).toFixed(1)
  const line = (f: (k: number) => number) => { let s = ''; for (let k = 0; k < N; k++) s += (k ? 'L' : 'M') + X(k) + ' ' + f(k).toFixed(1); return s }
  const kA = VA.map((v) => v * 3.6), kB = VB.map((v) => v * 3.6)
  const thr = (V: number[]) => V.map((v, k) => { const dv = V[(k + 1) % N] - v; return dv > 0.02 ? 100 : dv < -0.02 ? 0 : v > 89 ? 100 : 45 })
  const brk = (V: number[]) => V.map((v, k) => (V[(k + 1) % N] < v - 0.05 ? 1 : 0))
  const gear = (kmh: number[]) => kmh.map((x) => 1 + [95, 130, 165, 200, 235, 270, 300].filter((t) => x > t).length)
  const TA = thr(VA), TB = thr(VB), BA = brk(VA), BB = brk(VB), GA = gear(kA), GB = gear(kB)
  const rects = (B: number[], y0: number, y1: number) => { let s = ''; for (let k = 0; k < N; k++) if (B[k]) s += 'M' + X(k) + ' ' + y0 + 'H' + X(k + 1) + 'V' + y1 + 'H' + X(k) + 'Z'; return s || 'M0 0' }
  const delta: number[] = []
  for (let k = 0; k < N; k++) delta.push(tB[k] - tA[k])
  const dm = Math.max(0.05, Math.max(...delta.map(Math.abs))) * 1.15
  const dl = line((k) => 100 - (delta[k] / dm) * 90)
  const corners: number[] = []
  for (let k = 0; k < N; k++) {
    const a = VA[(k - 1 + N) % N], b = VA[(k + 1) % N]
    if (VA[k] < a && VA[k] <= b && kA[k] < 250 && !corners.some((c) => Math.abs(c - k) < 10)) corners.push(k)
  }
  const seg = (a: number, b: number) => { let s = ''; for (let k = a; k <= b; k++) { const p = S[k % N]; s += (k === a ? 'M' : 'L') + p[0].toFixed(1) + ' ' + p[1].toFixed(1) } return s }
  let domA = '', domB = '', nA = 0, nB = 0
  const M = 25
  for (let m = 0; m < M; m++) {
    const a = Math.floor((m * N) / M), b = Math.floor(((m + 1) * N) / M)
    if (tA[b] - tA[a] <= tB[b] - tB[a]) { domA += seg(a, b); nA++ } else { domB += seg(a, b); nB++ }
  }
  const s1 = Math.floor(N / 3), s2 = Math.floor((2 * N) / 3)
  const secA = [tA[s1], tA[s2] - tA[s1], tA[N] - tA[s2]], secB = [tB[s1], tB[s2] - tB[s1], tB[N] - tB[s2]]
  const purple = '#B36BFF', plain = '#D6D6D2'
  const secRow = (nm: string, c: string, me: number[], ot: number[], lapMe: number, lapOt: number) => ({
    n: nm, c, s: me.map((x) => x.toFixed(3)), cs: me.map((x, i) => (x <= ot[i] ? purple : plain)), ws: me.map((x, i) => (x <= ot[i] ? 700 : 400)),
    lap: fmtLap(lapMe), cl: lapMe <= lapOt ? purple : plain,
  })
  // темп гонки, 57 кругов, по одному пит-стопу
  const LAPS = 57, pitA = 17, pitB = 21
  const pace = (base: number, pit: number, degA: number, degB: number, ph: number) => {
    const out: number[] = []
    for (let l = 1; l <= LAPS; l++) {
      const inSt = l <= pit ? l : l - pit, deg = l <= pit ? degA : degB
      let t = base + 1.8 - l * 0.045 + inSt * deg + 0.18 * Math.sin(l * 0.9 + ph)
      if (l === pit) t += 21.5
      if (l === pit + 1) t += 1.2
      out.push(t)
    }
    return out
  }
  const lapA = pace(tA[N] + 4.2, pitA, 0.062, 0.038, 0.3), lapB = pace(tB[N] + 4.2, pitB, 0.055, 0.041, 1.7)
  const clean = lapA.concat(lapB).filter((_, i) => (i % LAPS) + 1 !== pitA && (i % LAPS) + 1 !== pitB)
  const lo = Math.min(...clean) - 0.3, hi = Math.max(...clean) + 0.3
  const ly = (t: number) => Math.max(-6, Math.min(306, 300 - ((t - lo) / (hi - lo)) * 300))
  const lpath = (arr: number[]) => arr.map((t, i) => (i ? 'L' : 'M') + ((i * 1000) / (LAPS - 1)).toFixed(1) + ' ' + ly(t).toFixed(1)).join('')
  const px = (lap: number) => (((lap - 1) * 1000) / (LAPS - 1)).toFixed(1)
  const full = (T: number[]) => Math.round((T.filter((v) => v === 100).length / N) * 100)
  const tyre = (c: string) => (c === 'S' ? '#E10600' : c === 'M' ? '#F5C518' : '#E8E8E4')

  return {
    N, S, kA, kB, TA, TB, GA, GB, delta,
    spA: line((k) => 300 - ((kA[k] - 60) / 280) * 300), spB: line((k) => 300 - ((kB[k] - 60) / 280) * 300),
    thA: line((k) => 140 - TA[k] * 1.3), thB: line((k) => 140 - TB[k] * 1.3), brA: rects(BA, 165, 195), brB: rects(BB, 215, 245),
    grA: line((k) => 300 - ((GA[k] - 1) / 7) * 280), grB: line((k) => 300 - ((GB[k] - 1) / 7) * 280),
    dl, dlArea: dl + 'L1000 100L0 100Z', dlMax: dm.toFixed(3),
    turns: corners.map((c, i) => ({ l: 'T' + (i + 1), x: ((c / (N - 1)) * 100).toFixed(1) + '%' })),
    track: seg(0, N) + 'Z', domA: domA || 'M0 0', domB: domB || 'M0 0', domAn: nA + '/' + M, domBn: nB + '/' + M,
    sec: [secRow('ANT', '#00D7B6', secA, secB, tA[N], tB[N]), secRow('VER', '#4781D7', secB, secA, tB[N], tA[N])],
    lpA: lpath(lapA), lpB: lpath(lapB), pits: `M${px(pitA)} 0V300M${px(pitB)} 0V300`, lpTop: fmtLap(lo).slice(0, -2), lpBot: fmtLap(hi).slice(0, -2),
    stints: ([['ANT', [['M', pitA], ['H', LAPS - pitA]]], ['VER', [['M', pitB], ['H', LAPS - pitB]]]] as [string, [string, number][]][]).map(([nm, st]) => ({
      n: nm, parts: st.map(([cmp, f]) => ({ f, label: cmp + ' · ' + f, c: tyre(cmp) })),
    })),
    kpi: { lapA: fmtLap(tA[N]), lapB: fmtLap(tB[N]), topA: Math.round(Math.max(...kA)), topB: Math.round(Math.max(...kB)), fullA: full(TA), fullB: full(TB), gap: tB[N] - tA[N] },
  }
}
