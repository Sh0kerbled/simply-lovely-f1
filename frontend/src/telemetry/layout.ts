/* Движок доски: 12 колонок, карточки на клетках, без наложений.
   Аналогия — тетрис наоборот: двигаемую карточку держим, всех, кого она задела, сталкиваем вниз,
   потом всё, что висит в воздухе, «всплывает» вверх (settle). Без внешних библиотек — так же, как в макете. */

export const CARD_TYPES = ['speed', 'inputs', 'gear', 'delta', 'map', 'sectors', 'laps', 'tyres', 'kpi'] as const
export type CardType = (typeof CARD_TYPES)[number]
export interface Item { id: CardType; x: number; y: number; w: number; h: number }

export const COLS = 12, ROW_H = 72, GAP = 12, MAX_H = 10
export const MIN: Record<CardType, [number, number]> = { speed: [4, 3], inputs: [4, 3], gear: [3, 2], delta: [4, 2], map: [3, 3], sectors: [3, 2], laps: [4, 3], tyres: [3, 2], kpi: [4, 2] }
export const DEF: Record<CardType, [number, number]> = { speed: [8, 4], inputs: [6, 3], gear: [6, 3], delta: [8, 3], map: [4, 4], sectors: [4, 3], laps: [8, 4], tyres: [4, 4], kpi: [12, 2] }
export type Preset = 'quali' | 'race'
const PRESETS: Record<Preset, [CardType, number, number, number, number][]> = {
  quali: [['speed', 0, 0, 8, 4], ['map', 8, 0, 4, 4], ['delta', 0, 4, 8, 3], ['sectors', 8, 4, 4, 3], ['inputs', 0, 7, 6, 3], ['gear', 6, 7, 6, 3], ['kpi', 0, 10, 12, 2]],
  race: [['laps', 0, 0, 8, 4], ['tyres', 8, 0, 4, 4], ['kpi', 0, 4, 12, 2], ['speed', 0, 6, 7, 4], ['map', 7, 6, 5, 4]],
}

export const fromPreset = (k: Preset): Item[] => PRESETS[k].map(([id, x, y, w, h]) => ({ id, x, y, w, h }))
export const clone = (l: Item[]) => l.map((i) => ({ ...i }))

export function isValid(l: unknown): l is Item[] {
  return Array.isArray(l) && l.length > 0 && l.every((i) => i && (CARD_TYPES as readonly string[]).includes(i.id)
    && [i.x, i.y, i.w, i.h].every((n) => Number.isInteger(n) && n >= 0) && i.x + i.w <= COLS)
}

const hit = (a: Item, b: Item) => a.id !== b.id && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

/** Убирает наложения. fixedId — карточка, которую держат: она стоит, остальные уступают. Мутирует items. */
export function settle(items: Item[], fixedId: CardType | null = null): Item[] {
  const fixed = fixedId ? items.find((i) => i.id === fixedId) : undefined
  if (fixed) {
    const q = [fixed]
    while (q.length) {
      const cur = q.shift()!
      for (const o of items) if (o !== fixed && o !== cur && hit(cur, o)) { o.y = cur.y + cur.h; q.push(o) }
    }
  }
  const placed: Item[] = fixed ? [fixed] : []
  items.filter((i) => i !== fixed).sort((a, b) => a.y - b.y || a.x - b.x).forEach((it) => {
    it.y = Math.max(0, it.y)
    while (it.y > 0 && !placed.some((p) => hit({ ...it, y: it.y - 1 }, p))) it.y--
    while (placed.some((p) => hit(it, p))) it.y++
    placed.push(it)
  })
  return items
}

export function findFree(items: Item[], id: CardType, w: number, h: number): Item {
  for (let y = 0; y < 200; y++) for (let x = 0; x + w <= COLS; x++) {
    const c = { id, x, y, w, h }
    if (!items.some((o) => hit(c, o))) return c
  }
  return { id, x: 0, y: 0, w, h }
}

/** Шаг с клавиатуры/кнопок «···»: dx/dy — сдвиг, dw/dh — размер. По вертикали карточки меняются местами с соседом. */
export function nudge(layout: Item[], id: CardType, dx: number, dy: number, dw: number, dh: number): Item[] {
  const items = clone(layout), m = items.find((i) => i.id === id)!, mn = MIN[id]
  m.w = Math.max(mn[0], Math.min(COLS, m.w + dw))
  m.h = Math.max(mn[1], Math.min(MAX_H, m.h + dh))
  m.x = Math.max(0, Math.min(COLS - m.w, m.x + dx))
  const sameCols = (o: Item) => o.id !== id && o.x < m.x + m.w && o.x + o.w > m.x
  if (dy < 0) {
    const above = items.filter((o) => sameCols(o) && o.y + o.h <= m.y).sort((a, b) => b.y - a.y)[0]
    if (above) { const top = above.y; above.y = top + m.h; m.y = top }
  } else if (dy > 0) {
    const below = items.filter((o) => sameCols(o) && o.y >= m.y + m.h).sort((a, b) => a.y - b.y)[0]
    if (below) { const top = m.y; below.y = top; m.y = top + below.h }
  }
  return settle(settle(items, id), null)
}
