/** Время в мс → «1:23.456» или, если есть часы, «1:23:58.209». */
export function fmtMs(ms: number): string {
  const t = Math.round(ms), h = Math.floor(t / 3600000), m = Math.floor((t % 3600000) / 60000), s = (t % 60000) / 1000
  const sec = s.toFixed(3).padStart(6, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/** Фамилия — последнее слово, имя — всё до него («Andrea Kimi Antonelli» → «Andrea Kimi» / «Antonelli»). */
export function splitName(full: string): [string, string] {
  const i = full.lastIndexOf(' ')
  return i < 0 ? ['', full] : [full.slice(0, i), full.slice(i + 1)]
}
