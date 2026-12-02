/** Названия сессий по языкам [ru, kz, en] — по коду, который отдаёт API. */
export const KIND: Record<string, [string, string, string]> = {
  FP1: ['Практика 1', '1-жаттығу', 'Practice 1'],
  FP2: ['Практика 2', '2-жаттығу', 'Practice 2'],
  FP3: ['Практика 3', '3-жаттығу', 'Practice 3'],
  SQ: ['Спринт-квалификация', 'Спринт іріктеуі', 'Sprint qualifying'],
  S: ['Спринт', 'Спринт', 'Sprint'],
  Q: ['Квалификация', 'Іріктеу', 'Qualifying'],
  R: ['Гонка', 'Жарыс', 'Race'],
}
export const LOCALE = { ru: 'ru-RU', kz: 'kk-KZ', en: 'en-GB' } as const

/** Цвет команды из API (hex без #) → CSS-цвет. */
export const teamColor = (c?: string) => (c ? '#' + c : 'var(--line2)')
