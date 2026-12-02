/* Сезон 2026 — данные из макетов. Это ВРЕМЕННО: в M2 страницы возьмут то же самое из API (/api/f1/...),
   который наполняется ingest-командами из FastF1. Источник результатов: formula1.com. */
import type { Lang } from '../i18n'

export type TeamCode = 'MER' | 'RBR' | 'FER' | 'MCL' | 'AST' | 'WIL' | 'VCARB' | 'ALP' | 'AUD' | 'HAA' | 'CAD'

/** Цвета команд — только для данных. Audi/Haas/Cadillac подобраны примерно (уточнить). */
export const TEAMS: Record<TeamCode, { name: string; color: string }> = {
  MER: { name: 'Mercedes', color: '#00D7B6' },
  RBR: { name: 'Red Bull Racing', color: '#4781D7' },
  FER: { name: 'Ferrari', color: '#ED1131' },
  MCL: { name: 'McLaren', color: '#F47600' },
  AST: { name: 'Aston Martin', color: '#229971' },
  WIL: { name: 'Williams', color: '#1868DB' },
  VCARB: { name: 'Racing Bulls', color: '#6C98FF' },
  ALP: { name: 'Alpine', color: '#00A1E8' },
  AUD: { name: 'Audi', color: '#9EA2A8' },
  HAA: { name: 'Haas F1 Team', color: '#DADAD6' },
  CAD: { name: 'Cadillac', color: '#C9A64A' },
}

/** Старт гонки в Абу-Даби: 6 дек 2026, 17:00 местного (UTC+4). Время уточнить по официальному расписанию. */
export const NEXT_RACE_START = Date.UTC(2026, 11, 6, 13, 0, 0)

type Drv = 'ANT' | 'RUS' | 'HAM' | 'LEC' | 'NOR' | 'VER'
export const DRIVER_SHORT: Record<Drv, [string, string, string]> = {
  ANT: ['К. Антонелли', 'К. Антонелли', 'K. Antonelli'],
  RUS: ['Дж. Рассел', 'Дж. Рассел', 'G. Russell'],
  HAM: ['Л. Хэмилтон', 'Л. Хэмилтон', 'L. Hamilton'],
  LEC: ['Ш. Леклер', 'Ш. Леклер', 'C. Leclerc'],
  NOR: ['Л. Норрис', 'Л. Норрис', 'L. Norris'],
  VER: ['М. Ферстаппен', 'М. Ферстаппен', 'M. Verstappen'],
}

export type RoundStatus = 'done' | 'next' | 'moved' | 'cancelled'
export interface Round {
  name: [string, string, string] // ru, kz, en
  circuit: string
  month: number // месяц гонки 0–11
  raceDay: number
  firstDay: number
  sprint: boolean
  winner: Drv | null
  team: TeamCode | null
  status: RoundStatus
  slug?: string // есть страница результатов
}

const r = (ru: string, kz: string, en: string, circuit: string, month: number, raceDay: number, firstDay: number, sprint: 0 | 1, winner: Drv | null, team: TeamCode | null, status: RoundStatus = 'done', slug?: string): Round =>
  ({ name: [ru, kz, en], circuit, month, raceDay, firstDay, sprint: !!sprint, winner, team, status, slug })

export const CALENDAR: Round[] = [
  r('Австралия', 'Австралия', 'Australia', 'Albert Park · Melbourne', 2, 8, 6, 0, 'RUS', 'MER'),
  r('Китай', 'Қытай', 'China', 'Shanghai International Circuit', 2, 15, 13, 1, 'ANT', 'MER'),
  r('Япония', 'Жапония', 'Japan', 'Suzuka', 2, 29, 27, 0, 'ANT', 'MER'),
  r('Бахрейн', 'Бахрейн', 'Bahrain', 'Sakhir', 3, 12, 10, 0, null, null, 'moved'),
  r('Саудовская Аравия', 'Сауд Арабиясы', 'Saudi Arabia', 'Jeddah Corniche Circuit', 3, 19, 17, 0, null, null, 'cancelled'),
  r('Майами', 'Майами', 'Miami', 'Miami International Autodrome', 4, 3, 1, 1, 'ANT', 'MER'),
  r('Канада', 'Канада', 'Canada', 'Circuit Gilles Villeneuve · Montréal', 4, 24, 22, 1, 'ANT', 'MER'),
  r('Монако', 'Монако', 'Monaco', 'Circuit de Monaco', 5, 7, 5, 0, 'ANT', 'MER'),
  r('Барселона', 'Барселона', 'Barcelona-Catalunya', 'Circuit de Barcelona-Catalunya', 5, 14, 12, 0, 'HAM', 'FER'),
  r('Австрия', 'Австрия', 'Austria', 'Red Bull Ring · Spielberg', 5, 28, 26, 0, 'RUS', 'MER'),
  r('Великобритания', 'Ұлыбритания', 'Great Britain', 'Silverstone', 6, 5, 3, 1, 'LEC', 'FER'),
  r('Бельгия', 'Бельгия', 'Belgium', 'Spa-Francorchamps', 6, 19, 17, 0, 'ANT', 'MER'),
  r('Венгрия', 'Венгрия', 'Hungary', 'Hungaroring · Budapest', 6, 26, 24, 0, 'NOR', 'MCL'),
  r('Нидерланды', 'Нидерланд', 'Netherlands', 'Zandvoort', 7, 23, 21, 1, 'NOR', 'MCL'),
  r('Италия', 'Италия', 'Italy', 'Monza', 8, 6, 4, 0, 'ANT', 'MER'),
  r('Испания', 'Испания', 'Spain', 'Madring · Madrid', 8, 13, 11, 0, 'ANT', 'MER'),
  r('Азербайджан', 'Әзірбайжан', 'Azerbaijan', 'Baku City Circuit', 8, 26, 24, 0, 'RUS', 'MER'),
  r('Бахрейн · в Малайзии', 'Бахрейн · Малайзияда', 'Bahrain · in Malaysia', 'Sepang International Circuit', 9, 4, 2, 0, 'VER', 'RBR'),
  r('Сингапур', 'Сингапур', 'Singapore', 'Marina Bay Street Circuit', 9, 11, 9, 1, 'VER', 'RBR'),
  r('США', 'АҚШ', 'United States', 'Circuit of the Americas · Austin', 9, 25, 23, 0, 'ANT', 'MER'),
  r('Мексика', 'Мексика', 'Mexico', 'Autódromo Hermanos Rodríguez · Mexico City', 10, 1, 30, 0, 'VER', 'RBR'),
  r('Бразилия', 'Бразилия', 'Brazil', 'Interlagos · São Paulo', 10, 8, 6, 0, 'NOR', 'MCL'),
  r('Лас-Вегас', 'Лас-Вегас', 'Las Vegas', 'Las Vegas Strip Circuit', 10, 21, 19, 0, 'VER', 'RBR'),
  r('Катар', 'Катар', 'Qatar', 'Lusail International Circuit', 10, 29, 27, 0, 'ANT', 'MER', 'done', 'qatar'),
  r('Абу-Даби', 'Абу-Даби', 'Abu Dhabi', 'Yas Marina Circuit', 11, 6, 4, 0, null, null, 'next'),
]

export const langIndex = (l: Lang) => (l === 'en' ? 2 : l === 'kz' ? 1 : 0)

/** Личный зачёт после Катара (топ-5). */
export const STANDINGS: { first: [string, string]; last: [string, string]; team: TeamCode; pts: number }[] = [
  { first: ['Кими', 'Kimi'], last: ['Антонелли', 'Antonelli'], team: 'MER', pts: 427 },
  { first: ['Макс', 'Max'], last: ['Ферстаппен', 'Verstappen'], team: 'RBR', pts: 316 },
  { first: ['Джордж', 'George'], last: ['Рассел', 'Russell'], team: 'MER', pts: 282 },
  { first: ['Льюис', 'Lewis'], last: ['Хэмилтон', 'Hamilton'], team: 'FER', pts: 275 },
  { first: ['Ландо', 'Lando'], last: ['Норрис', 'Norris'], team: 'MCL', pts: 274 },
]

export type Gap = number | 'L1' | 'L2' | 'L3' | 'DNF' | string
export interface ResultRow { pos: number | 'NC'; num: number; first: [string, string]; last: [string, string]; team: TeamCode; laps: number; gap: Gap; pts: number }
const rr = (pos: number | 'NC', num: number, fr: string, lr: string, fe: string, le: string, team: TeamCode, laps: number, gap: Gap, pts: number): ResultRow =>
  ({ pos, num, first: [fr, fe], last: [lr, le], team, laps, gap, pts })

/** Гран-при Катара 2026, гонка. Для P1 в gap — время гонки. */
export const QATAR_RACE: ResultRow[] = [
  rr(1, 12, 'Кими', 'Антонелли', 'Kimi', 'Antonelli', 'MER', 57, '1:23:58.209', 25),
  rr(2, 63, 'Джордж', 'Рассел', 'George', 'Russell', 'MER', 57, 31.476, 18),
  rr(3, 81, 'Оскар', 'Пиастри', 'Oscar', 'Piastri', 'MCL', 57, 33.017, 15),
  rr(4, 3, 'Макс', 'Ферстаппен', 'Max', 'Verstappen', 'RBR', 57, 34.254, 12),
  rr(5, 1, 'Ландо', 'Норрис', 'Lando', 'Norris', 'MCL', 57, 39.131, 10),
  rr(6, 44, 'Льюис', 'Хэмилтон', 'Lewis', 'Hamilton', 'FER', 57, 57.518, 8),
  rr(7, 16, 'Шарль', 'Леклер', 'Charles', 'Leclerc', 'FER', 57, 58.001, 6),
  rr(8, 6, 'Исак', 'Аджар', 'Isack', 'Hadjar', 'RBR', 57, 59.323, 4),
  rr(9, 30, 'Лиам', 'Лоусон', 'Liam', 'Lawson', 'VCARB', 56, 'L1', 2),
  rr(10, 5, 'Габриэл', 'Бортолето', 'Gabriel', 'Bortoleto', 'AUD', 56, 'L1', 1),
  rr(11, 87, 'Оливер', 'Бирман', 'Oliver', 'Bearman', 'HAA', 56, 'L1', 0),
  rr(12, 27, 'Нико', 'Хюлькенберг', 'Nico', 'Hulkenberg', 'AUD', 56, 'L1', 0),
  rr(13, 43, 'Франко', 'Колапинто', 'Franco', 'Colapinto', 'ALP', 56, 'L1', 0),
  rr(14, 10, 'Пьер', 'Гасли', 'Pierre', 'Gasly', 'ALP', 56, 'L1', 0),
  rr(15, 55, 'Карлос', 'Сайнс', 'Carlos', 'Sainz', 'WIL', 56, 'L1', 0),
  rr(16, 51, 'Рафаэл', 'Камара', 'Rafael', 'Camara', 'HAA', 56, 'L1', 0),
  rr(17, 23, 'Александер', 'Албон', 'Alexander', 'Albon', 'WIL', 55, 'L2', 0),
  rr(18, 11, 'Серхио', 'Перес', 'Sergio', 'Perez', 'CAD', 55, 'L2', 0),
  rr(19, 77, 'Валттери', 'Боттас', 'Valtteri', 'Bottas', 'CAD', 54, 'L3', 0),
  rr('NC', 14, 'Фернандо', 'Алонсо', 'Fernando', 'Alonso', 'AST', 34, 'DNF', 0),
  rr('NC', 18, 'Лэнс', 'Стролл', 'Lance', 'Stroll', 'AST', 25, 'DNF', 0),
  rr('NC', 41, 'Арвид', 'Линдблад', 'Arvid', 'Lindblad', 'VCARB', 12, 'DNF', 0),
]

/** Схема трассы-иллюстрации (не реальная геометрия Яс Марины). */
export const TRACK_PATH = 'M120 420 L180 180 Q190 140 230 145 L520 170 Q560 175 575 140 L610 70 Q625 40 660 50 L860 110 Q900 122 890 165 L860 300 Q850 335 815 330 L640 310 Q600 306 590 340 L575 420 Q565 460 525 465 L190 480 Q130 482 120 420 Z'
export const TRACK_PATH_2 = 'M150 300 Q150 140 300 120 L700 100 Q860 95 870 220 Q880 330 760 350 L560 380 Q500 390 520 450 Q540 510 470 520 L260 520 Q150 515 150 400 Z'

/** 22 болида на сетке 2026 — цвета точек на герое главной. */
export const GRID_COLORS = ['#00D7B6', '#4781D7', '#ED1131', '#00D7B6', '#F47600', '#4781D7', '#ED1131', '#229971', '#F47600', '#00A1E8', '#1868DB', '#229971', '#00A1E8', '#6C98FF', '#F2F2F0', '#1868DB', '#9C9FA2', '#6C98FF', '#C9A64A', '#F2F2F0', '#9C9FA2', '#C9A64A']
