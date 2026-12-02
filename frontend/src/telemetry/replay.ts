/* Модель повтора гонки (Катар 2026). Финишный порядок, отставания и круги сходов — из протокола (QATAR_RACE).
   Позиции ПО ХОДУ гонки смоделированы: пропорциональный темп + колебание в середине, которое к финишу
   гасится до нуля, поэтому на флаге порядок совпадает с официальным.
   shortcut: модель, а не данные — в M2 заменить на позиции из FastF1 (session.pos_data). */
import { QATAR_RACE, type ResultRow } from '../data/season2026'

export const RACE_S = 5038.209 // время победителя 1:23:58.209
export const LAPS = 57
export const LAP_S = RACE_S / LAPS

export interface Car { row: ResultRow; code: string; finLaps: number; dnfLap: number | null }

export const CARS: Car[] = QATAR_RACE.map((row) => {
  const dnf = row.gap === 'DNF'
  const finLaps = dnf ? row.laps
    : typeof row.gap === 'number' ? LAPS * (1 - row.gap / RACE_S)
    : row.pos === 1 ? LAPS
    : LAPS - Number(String(row.gap).slice(1)) - 0.35 // круговые: целые круги отставания
  return { row, code: row.last[1].slice(0, 3).toUpperCase(), finLaps, dnfLap: dnf ? row.laps : null }
})

/** Сколько кругов проехал болид i, когда лидер на круге L. */
export function progress(i: number, L: number) {
  const c = CARS[i]
  let p = L * (c.finLaps / LAPS) + (L > 0.5 ? 0.18 * Math.sin(L * 0.21 + i * 1.7) * Math.sin((Math.PI * L) / LAPS) : 0) - i * 0.004
  if (c.dnfLap) p = Math.min(p, c.dnfLap)
  return Math.max(-0.1, p)
}

export interface Standing { i: number; p: number; out: boolean }

/** Порядок на круге L: сошедшие — вниз, остальные по пройденной дистанции. */
export function standings(L: number): Standing[] {
  return CARS.map((c, i) => ({ i, p: progress(i, L), out: !!(c.dnfLap && L >= c.dnfLap) }))
    .sort((a, b) => Number(a.out) - Number(b.out) || b.p - a.p)
}

/** События с кругом, для списка и отметок на таймлайне. */
export const EVENTS = [
  { lap: 0, kind: 'start' as const },
  ...CARS.filter((c) => c.dnfLap).map((c) => ({ lap: c.dnfLap!, kind: 'dnf' as const, car: c })).sort((a, b) => a.lap - b.lap),
  { lap: LAPS, kind: 'finish' as const },
]
