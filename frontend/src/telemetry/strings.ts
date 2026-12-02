import type { Dict } from '../i18n'
import type { CardType } from './layout'

type S = {
  session: string; title: string; layout: string; presets: [string, string]; reset: string; hint: string; add: string; onBoard: string
  names: Record<CardType, [string, string]>; thr: string; brk: string; ahead: string; minis: string; lap: string; fastest: string; lapN: string; pit: string
  kpi: [string, string, string, string]; kmh: string; grip: string; gripHelp: string; rsA: string; remove: string; menu: string
  acts: [string, string][]; col: string; row: string; demo: string
  pick: [string, string, string, string, string]; loading: string; empty: string; noTel: string; failed: string; lapOf: string; best: string
}

export const telT: Dict<S> = {
  ru: { session: 'Гран-при Катара 2026 · Квалификация', title: 'Телеметрия', layout: 'Раскладка', presets: ['Квалификация', 'Гонка'], reset: 'Сбросить',
    hint: 'Тяните за ⠿ чтобы переставить, за угол — чтобы изменить размер', add: 'Добавить карточку', onBoard: 'на доске',
    names: { speed: ['Скорость', 'км/ч по дистанции круга'], inputs: ['Газ и тормоз', 'положение педалей'], gear: ['Передачи', 'по дистанции'], delta: ['Дельта времени', 'второй пилот относительно первого'], map: ['Доминирование на трассе', 'кто быстрее по минисекторам'], sectors: ['Секторы', 'лучший круг'], laps: ['Темп по кругам', 'время каждого круга'], tyres: ['Стратегия шин', 'стинты'], kpi: ['Сводка круга', 'два выбранных круга'] },
    thr: 'Газ', brk: 'Тормоз', ahead: 'впереди', minis: '25 минисекторов', lap: 'Круг', fastest: 'быстрее в секторе', lapN: 'Круг', pit: 'пунктир — пит-стопы',
    kpi: ['Лучший круг', 'Макс. скорость', 'Полный газ', 'Отрыв'], kmh: 'км/ч', grip: 'Переместить карточку', gripHelp: 'стрелки — двигать, Shift + стрелки — размер', rsA: 'Изменить размер', remove: 'Убрать карточку', menu: 'Управление карточкой',
    acts: [['←', 'Влево'], ['→', 'Вправо'], ['↑', 'Выше'], ['↓', 'Ниже'], ['− Ш', 'Уже'], ['+ Ш', 'Шире'], ['− В', 'Ниже по высоте'], ['+ В', 'Выше по высоте']], col: 'колонка', row: 'ряд',
    demo: 'Демо-данные: модель круга на условной трассе. После загрузки сессии с телеметрией в админке карточки покажут реальные данные. Раскладка сохраняется в браузере.',
    pick: ['Сезон', 'Гран-при', 'Сессия', 'Пилот 1', 'Пилот 2'], loading: 'Загружаю…', empty: 'В базе пока нет загруженных сессий с телеметрией — показана демо-модель.', noTel: 'У этого пилота нет телеметрии в выбранной сессии.', failed: 'Не удалось получить данные. Попробуйте обновить страницу.', lapOf: 'Круг', best: 'лучший' },
  kz: { session: 'Катар Гран-приі 2026 · Іріктеу', title: 'Телеметрия', layout: 'Орналасу', presets: ['Іріктеу', 'Жарыс'], reset: 'Қалпына келтіру',
    hint: 'Орнын ауыстыру үшін ⠿ белгісінен, өлшемі үшін бұрышынан тартыңыз', add: 'Карточка қосу', onBoard: 'тақтада',
    names: { speed: ['Жылдамдық', 'айналым бойынша км/сағ'], inputs: ['Газ бен тежегіш', 'педальдар'], gear: ['Берілістер', 'қашықтық бойынша'], delta: ['Уақыт айырмасы', 'екінші пилот бірінші пилотқа қатысты'], map: ['Трассадағы басымдық', 'минисекторлар бойынша'], sectors: ['Секторлар', 'үздік айналым'], laps: ['Айналымдар қарқыны', 'әр айналым уақыты'], tyres: ['Шина стратегиясы', 'стинттер'], kpi: ['Айналым қорытындысы', 'екі таңдалған айналым'] },
    thr: 'Газ', brk: 'Тежегіш', ahead: 'алда', minis: '25 минисектор', lap: 'Айналым', fastest: 'секторда жылдамырақ', lapN: 'Айналым', pit: 'үзік сызық — пит-стоп',
    kpi: ['Үздік айналым', 'Ең жоғары жылдамдық', 'Толық газ', 'Айырма'], kmh: 'км/сағ', grip: 'Карточканы жылжыту', gripHelp: 'бағыттауыштар — жылжыту, Shift — өлшем', rsA: 'Өлшемін өзгерту', remove: 'Карточканы алып тастау', menu: 'Карточканы басқару',
    acts: [['←', 'Солға'], ['→', 'Оңға'], ['↑', 'Жоғары'], ['↓', 'Төмен'], ['− Е', 'Тарырақ'], ['+ Е', 'Кеңірек'], ['− Б', 'Аласарақ'], ['+ Б', 'Биігірек']], col: 'баған', row: 'қатар',
    demo: 'Демо-деректер: шартты трассадағы айналым моделі. Әкімшілікте телеметриясы бар сессия жүктелгеннен кейін нақты деректер көрсетіледі. Орналасу браузерде сақталады.',
    pick: ['Маусым', 'Гран-при', 'Сессия', '1-пилот', '2-пилот'], loading: 'Жүктелуде…', empty: 'Телеметриясы бар жүктелген сессия әлі жоқ — демо-модель көрсетілген.', noTel: 'Бұл пилотта таңдалған сессияда телеметрия жоқ.', failed: 'Деректерді алу мүмкін болмады. Бетті жаңартып көріңіз.', lapOf: 'Айналым', best: 'үздік' },
  en: { session: 'Qatar Grand Prix 2026 · Qualifying', title: 'Telemetry', layout: 'Layout', presets: ['Qualifying', 'Race'], reset: 'Reset',
    hint: 'Drag ⠿ to move, drag the corner to resize', add: 'Add a card', onBoard: 'on board',
    names: { speed: ['Speed', 'km/h over lap distance'], inputs: ['Throttle & brake', 'pedal inputs'], gear: ['Gears', 'over distance'], delta: ['Time delta', 'second driver relative to the first'], map: ['Track dominance', 'faster per mini-sector'], sectors: ['Sectors', 'best lap'], laps: ['Lap pace', 'time of every lap'], tyres: ['Tyre strategy', 'stints'], kpi: ['Lap summary', 'the two chosen laps'] },
    thr: 'Throttle', brk: 'Brake', ahead: 'ahead', minis: '25 mini-sectors', lap: 'Lap', fastest: 'fastest in sector', lapN: 'Lap', pit: 'dashed — pit stops',
    kpi: ['Best lap', 'Top speed', 'Full throttle', 'Gap'], kmh: 'km/h', grip: 'Move card', gripHelp: 'arrows move, Shift + arrows resize', rsA: 'Resize', remove: 'Remove card', menu: 'Card controls',
    acts: [['←', 'Left'], ['→', 'Right'], ['↑', 'Up'], ['↓', 'Down'], ['− W', 'Narrower'], ['+ W', 'Wider'], ['− H', 'Shorter'], ['+ H', 'Taller']], col: 'column', row: 'row',
    demo: 'Demo data: a lap model on a stand-in track. Once a session with telemetry is loaded in the admin, cards show real data. Your layout is saved in this browser.',
    pick: ['Season', 'Grand Prix', 'Session', 'Driver 1', 'Driver 2'], loading: 'Loading…', empty: 'No loaded session with telemetry yet — showing the demo model.', noTel: 'This driver has no telemetry in the selected session.', failed: 'Could not load the data. Try refreshing the page.', lapOf: 'Lap', best: 'best' },
}
