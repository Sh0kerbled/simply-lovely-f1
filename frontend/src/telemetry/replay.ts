/* Повтор гонки. Всё считается от границ кругов: b[k] — секунда от старта, когда пилот начал круг k+1 (b[-1] — конец последнего).
   Источник — API (fromApi) или демо-модель Катара 2026 (demoRace), пока в базе нет загруженных гонок. */
import type { F1Replay } from '../api'
import { QATAR_RACE, TEAMS } from '../data/season2026'
import { splitName } from '../data/fmt'
import { teamColor } from '../data/kinds'
import { trackPoints } from './model'
import { fit, fitter } from './real'

export interface Car {
  code: string; first: string; last: string; team: string; color: string; num: number | null; pos: number | null; out: boolean; b: number[]; pits: number[]; tyres: string
  xy?: { s: number; p: [number, number][] } // траектория в координатах карты, точка в секунду с секунды s
}
export interface Ev { t: number; lap: number; kind: 'start' | 'dnf' | 'finish'; car?: Car }
export interface Race { laps: number; end: number; cars: Car[]; track: [number, number][]; events: Ev[] }

const N = 400 // точек контура: равные доли ВРЕМЕНИ круга, поэтому в медленных поворотах болиды «сгущаются», как в жизни

/** Сколько кругов пройдено к секунде t (дробное). До старта — 0, после последней границы — число пройденных кругов. */
export function progress(c: Car, t: number) {
  const b = c.b, n = b.length - 1
  if (n < 1 || t <= b[0]) return 0
  if (t >= b[n]) return n
  let lo = 0, hi = n
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b[m] <= t) lo = m; else hi = m }
  return lo + (t - b[lo]) / (b[lo + 1] - b[lo])
}

/** Секунда, когда пилот прошёл дистанцию p кругов (обратная к progress). */
export function timeAt(c: Car, p: number) {
  const b = c.b, n = b.length - 1
  if (n < 1) return 0
  const k = Math.max(0, Math.min(n - 1, Math.floor(p)))
  return b[k] + (b[k + 1] - b[k]) * Math.max(0, Math.min(1, p - k))
}

export interface Standing { i: number; p: number; out: boolean }

/** Порядок в секунду t: сошедшие — вниз, остальные по дистанции; финишировавшие — по времени финиша. */
export function standings(r: Race, t: number): Standing[] {
  return r.cars.map((c, i) => ({ i, p: progress(c, t), out: c.out && (c.b.length < 2 || t >= c.b[c.b.length - 1]) }))
    .sort((a, b) => Number(a.out) - Number(b.out) || b.p - a.p || r.cars[a.i].b[r.cars[a.i].b.length - 1] - r.cars[b.i].b[r.cars[b.i].b.length - 1])
}

/** Где болид в секунду t по траектории (между точками — линейно); null — траектории нет. */
export function where(c: Car, t: number): [number, number] | null {
  if (!c.xy || !c.xy.p.length) return null
  const p = c.xy.p, q = Math.max(0, Math.min(p.length - 1, t - c.xy.s)), k = Math.floor(q), f = q - k, a = p[k], b = p[Math.min(p.length - 1, k + 1)]
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
}

/** Точка на контуре для доли круга p. */
export function at(track: [number, number][], p: number): [number, number] {
  const n = track.length, q = (((p % 1) + 1) % 1) * n, k = Math.floor(q), f = q - k, a = track[k % n], b = track[(k + 1) % n]
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
}

function events(cars: Car[], laps: number): Ev[] {
  const winner = cars.find((c) => !c.out && c.b.length - 1 === laps)
  return [
    { t: 0, lap: 0, kind: 'start' },
    ...cars.filter((c) => c.out && c.b.length > 1).map((c) => ({ t: c.b[c.b.length - 1], lap: c.b.length - 1, kind: 'dnf' as const, car: c })).sort((a, b) => a.t - b.t),
    ...(winner ? [{ t: winner.b[laps], lap: laps, kind: 'finish' as const, car: winner }] : []),
  ]
}

export function fromApi(r: F1Replay): Race {
  const cars: Car[] = r.cars.map((c) => {
    const [first, last] = splitName(c.name)
    return { code: c.abbr, first, last, team: c.team, color: teamColor(c.color), num: c.number, pos: c.position, out: c.out, b: c.b, pits: c.pits, tyres: c.tyres }
  })
  // траектории: общий масштаб по всем точкам всех болидов (каждая 5-я — для рамки хватает)
  const bx: number[] = [], by: number[] = []
  r.cars.forEach((c) => { for (let k = 0; c.xy && k < c.xy.x.length; k += 5) { bx.push(c.xy.x[k]); by.push(c.xy.y[k]) } })
  const f = bx.length > 10 ? fitter(bx, by) : null
  if (f) r.cars.forEach((c, i) => { if (c.xy) cars[i].xy = { s: c.xy.s, p: c.xy.x.map((x, k) => f(x, c.xy!.y[k])) } })
  let track = trackPoints(N)
  const o = r.outline
  // контур — по траектории болида за второй круг: те же единицы, что у точек на карте
  const ref = f && cars.find((c) => c.xy && c.b.length > 3)
  const lap2 = ref ? ref.xy!.p.slice(Math.max(0, Math.round(ref.b[1] - ref.xy!.s)), Math.max(0, Math.round(ref.b[2] - ref.xy!.s)) + 1) : []
  if (lap2.length > 20) track = lap2
  else if (o && o.t.length > 10) { // иначе — круг телеметрии, в равных долях времени круга
    const T = o.t[o.t.length - 1], xs: number[] = [], ys: number[] = []
    for (let k = 0, j = 0; k < N; k++) {
      const tk = (k / N) * T
      while (j < o.t.length - 2 && o.t[j + 1] < tk) j++
      const w = Math.max(0, Math.min(1, (tk - o.t[j]) / (o.t[j + 1] - o.t[j] || 1)))
      xs.push(o.x[j] + (o.x[j + 1] - o.x[j]) * w); ys.push(o.y[j] + (o.y[j + 1] - o.y[j]) * w)
    }
    track = f ? xs.map((x, k) => f(x, ys[k])) : fit(xs, ys)
  }
  const end = Math.max(0, ...cars.map((c) => c.b[c.b.length - 1] ?? 0))
  return { laps: r.laps, end, cars, track, events: events(cars, r.laps) }
}

/* ---------- демо: Катар 2026 ----------
   Финишный порядок, отставания и круги сходов — из протокола (QATAR_RACE); позиции по ходу гонки смоделированы:
   пропорциональный темп + колебание в середине, которое к финишу гасится, поэтому на флаге порядок официальный. */
const RACE_S = 5038.209 // время победителя 1:23:58.209
const LAPS = 57

export function demoRace(en: 0 | 1): Race {
  const LAP_S = RACE_S / LAPS
  const cars: Car[] = QATAR_RACE.map((row, i) => {
    const dnf = row.gap === 'DNF'
    const finLaps = dnf ? LAPS - 0.6 // до схода — в темпе пелотона
      : typeof row.gap === 'number' ? LAPS * (1 - row.gap / RACE_S)
      : row.pos === 1 ? LAPS
      : LAPS - Number(String(row.gap).slice(1)) - 0.35 // круговые: целые круги отставания
    const prog = (L: number) => L * (finLaps / LAPS) + (L > 0.5 ? 0.18 * Math.sin(L * 0.21 + i * 1.7) * Math.sin((Math.PI * Math.min(L, LAPS)) / LAPS) : 0) - i * 0.004 // после флага колебание погашено
    const last = row.laps
    const b = [0]
    for (let L = 0, prev = prog(0); b.length <= last && L < LAPS + 3; L += 0.01) { // время пересечения каждой целой границы
      const p = prog(L + 0.01)
      if (Math.floor(p) > Math.floor(prev) && p >= 1) b.push(((L + ((Math.floor(p) - prev) / (p - prev)) * 0.01) * LAP_S))
      prev = p
    }
    const t = TEAMS[row.team]
    return { code: row.last[1].slice(0, 3).toUpperCase(), first: row.first[en], last: row.last[en], team: t.name, color: t.color, num: row.num,
      pos: typeof row.pos === 'number' ? row.pos : null, out: dnf, b: b.slice(0, last + 1), pits: [], tyres: '' }
  })
  return { laps: LAPS, end: Math.max(...cars.map((c) => c.b[c.b.length - 1])), cars, track: trackPoints(N), events: events(cars, LAPS) }
}
