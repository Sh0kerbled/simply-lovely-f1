/* Настоящие данные API → тот же Demo, что рисуют карточки доски. Два пилота: лучшие круги и все круги сессии. */
import type { F1Block, F1Lap, F1LapTelemetry } from '../api'
import { compose, type Demo, type Pilot, type Stint } from './model'

export interface Side { pilot: Pilot; tel: F1LapTelemetry; laps: F1Lap[] }

const N = 300

/** Значение ряда y в точке дистанции x (линейно); d — неубывающая дистанция круга. */
function at(d: number[], y: number[], x: number) {
  let lo = 0, hi = d.length - 1
  if (x <= d[0]) return y[0]
  if (x >= d[hi]) return y[hi]
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m] <= x) lo = m; else hi = m }
  const w = d[hi] === d[lo] ? 0 : (x - d[lo]) / (d[hi] - d[lo])
  return y[lo] + (y[hi] - y[lo]) * w
}
const mono = (d: number[]) => { let m = -Infinity; return d.map((x) => (m = Math.max(m, x))) } // дистанция иногда «пятится» на шаг

const COMPOUND: Record<string, string> = { SOFT: 'S', MEDIUM: 'M', HARD: 'H', INTERMEDIATE: 'I', WET: 'W' }

function stints(laps: F1Lap[]): Stint[] {
  const out: (Stint & { key: string })[] = []
  for (const l of laps) {
    const compound = COMPOUND[l.compound?.toUpperCase()] ?? '?', key = compound + (l.stint ?? '')
    const last = out[out.length - 1]
    if (last && last.key === key) last.laps++
    else out.push({ key, compound, laps: 1 })
  }
  return out
}

/** Координаты трассы (1/10 м) → поле карточки 960×580 с отступом, ось Y вверх. */
export function fit(px: number[], py: number[]): [number, number][] {
  const f = fitter(px, py)
  return px.map((x, i) => f(x, py[i]))
}

/** То же преобразование, но функцией: чтобы перевести другие точки в ту же систему (траектории болидов). */
export function fitter(px: number[], py: number[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < px.length; i++) { x0 = Math.min(x0, px[i]); x1 = Math.max(x1, px[i]); y0 = Math.min(y0, py[i]); y1 = Math.max(y1, py[i]) }
  const w = x1 - x0 || 1, h = y1 - y0 || 1
  const k = Math.min(880 / w, 500 / h), ox = (960 - w * k) / 2, oy = (580 - h * k) / 2
  return (x: number, y: number): [number, number] => [ox + (x - x0) * k, oy + (h - (y - y0)) * k]
}

/** null — нет координат трассы ни у одного из кругов (карта и дистанция без них не строятся). */
export function fromApi(a: Side, b: Side, nLaps: number): Demo | null {
  const xs = a.tel.data.x && a.tel.data.y ? a.tel.data : b.tel.data
  if (!xs.x || !xs.y) return null
  const da = mono(a.tel.data.d), db = mono(b.tel.data.d)
  const L = Math.min(da[da.length - 1], db[db.length - 1])
  if (!(L > 0)) return null
  const grid = Array.from({ length: N }, (_, k) => (k * L) / (N - 1))
  const series = (blk: F1Block, d: number[], key: 'v' | 'th' | 'br' | 'g' | 't') => grid.map((x) => at(d, blk[key], x))
  const side = (s: Side, d: number[]) => {
    const blk = s.tel.data, v = series(blk, d, 'v'), t = series(blk, d, 't').map((ms) => ms / 1000)
    t.push(Math.max(t[N - 1], (s.tel.lap.t ?? 0) / 1000)) // t[N] — время всего круга
    return {
      V: v.map((x) => x / 3.6), t, T: series(blk, d, 'th').map((x) => Math.round(Math.max(0, Math.min(100, x)))),
      B: series(blk, d, 'br').map((x) => (x >= 0.5 ? 1 : 0)), G: series(blk, d, 'g').map((x) => Math.max(1, Math.round(x))),
      sec: [0, 1, 2].map((i) => (s.tel.lap.s[i] ?? 0) / 1000), lap: t[N],
    }
  }
  const A = side(a, da), B = side(b, db)

  // трасса: координаты в 1/10 м → поле карточки 960×580 с отступом, ось Y вверх
  const xd = xs === a.tel.data ? da : db
  const px = grid.map((x) => at(xd, xs.x!, x)), py = grid.map((x) => at(xd, xs.y!, x))
  const S = fit(px, py)

  const lapTimes = (laps: F1Lap[]) => Array.from({ length: nLaps }, (_, i) => { const l = laps.find((x) => x.n === i + 1); return l?.t != null ? l.t / 1000 : null })
  return compose({
    N, S, pa: a.pilot, pb: b.pilot, VA: A.V, VB: B.V, tA: A.t, tB: B.t, TA: A.T, TB: B.T, BA: A.B, BB: B.B, GA: A.G, GB: B.G,
    lapT: [A.lap, B.lap], secs: [A.sec, B.sec],
    race: { nLaps, a: lapTimes(a.laps), b: lapTimes(b.laps), pits: [a.laps.filter((l) => l.pit_in).map((l) => l.n), b.laps.filter((l) => l.pit_in).map((l) => l.n)], stints: [stints(a.laps), stints(b.laps)] },
  })
}
