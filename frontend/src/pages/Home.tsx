import { useRef, useState, type MouseEvent } from 'react'
import { Countdown } from '../components/Countdown'
import { Footer, Header } from '../components/Layout'
import { TrackArt } from '../components/TrackArt'
import { NEXT_RACE_START, STANDINGS, TEAMS, TRACK_PATH, TRACK_PATH_2 } from '../data/season2026'
import { p2, useReducedMotion } from '../hooks'
import { useLang, useT, type Dict } from '../i18n'
import { Link } from '../router'
import { useShop } from '../shop/ShopContext'
import { iconOf } from '../shop/strings'

type Slide = { kicker: string; l1: string; l2: string; sub: string; cta1: string; cta2: string; rail: string }
const sl = (kicker: string, l1: string, l2: string, sub: string, cta1: string, cta2: string, rail: string): Slide => ({ kicker, l1, l2, sub, cta1, cta2, rail })

const T: Dict<{
  slides: Slide[]; ticker: string[]; weekendK: string; weekend: string; days: [string, string, string][]; seasonK: string; standings: string; pts: string
  after: string; all: string; champ: string; featT: string; featS: string; open: string; feats: [string, string][]; shopK: string; shopT: string; shopS: string
  catalog: string; add: string
}> = {
  ru: {
    slides: [
      sl('Финал сезона · 4–6 декабря', 'Гран-при', 'Абу-Даби', 'Яс Марина. Последний этап сезона 2026 — под светом прожекторов.', 'Расписание уикенда', 'Трасса и телеметрия', 'Абу-Даби'),
      sl('Чемпион мира 2026', 'Кими', 'Антонелли', 'Самый молодой чемпион в истории Формулы-1 — 20 лет и 68 дней. Титул взят досрочно, в Мехико.', 'Его сезон в цифрах', 'Все гонки 2026', 'Чемпион'),
      sl('Повтор этапа · 27–29 ноября', 'Гран-при', 'Катара', 'Лусаил. Каждый круг на карте трассы — позиции, пит-стопы и телеметрия.', 'Смотреть повтор', 'Результаты', 'Катар'),
    ],
    ticker: ['Кими Антонелли — чемпион мира 2026', 'Абу-Даби: 58 кругов', 'Длина трассы — 5,281 км', 'Рекорд круга — 1:26.103 (2021)', 'Первый Гран-при на Яс Марине — 2009', 'Битва за третье место: 8 очков на троих'],
    weekendK: 'Абу-Даби · Яс Марина', weekend: 'Расписание уикенда',
    days: [['04', 'дек · пт', 'Практика 1 · Практика 2'], ['05', 'дек · сб', 'Практика 3 · Квалификация'], ['06', 'дек · вс', 'Гонка']],
    seasonK: 'Сезон 2026', standings: 'Личный зачёт', pts: 'очков у Кими Антонелли за сезон', after: 'После Гран-при Катара', all: 'Весь зачёт',
    champ: 'Титул решён ещё в Мехико. В Абу-Даби разыграют третье место: Рассела, Хэмилтона и Норриса разделяют всего восемь очков.',
    featT: 'Разбор каждой гонки', featS: 'Сравнивайте круги, следите за стратегией и пересматривайте гонки — по каждой сессии с 2018 года.', open: 'Открыть',
    feats: [['Телеметрия', 'Скорость, газ, тормоз и передачи — круг против круга.'], ['Повтор гонки', 'Болиды на карте трассы: обгоны, пит-стопы, сейфти-кар.'], ['Шины и стратегия', 'Стинты и время в боксах у каждого пилота.'], ['Календарь', 'Все этапы сезона и протоколы сессий.']],
    shopK: 'Паддок-шоп', shopT: 'Экипировка команд', shopS: 'Официальный мерч по реальным ценам. Заказ оформляется сразу — без оплаты.', catalog: 'Весь каталог', add: 'В корзину',
  },
  kz: {
    slides: [
      sl('Маусым финалы · 4–6 желтоқсан', 'Абу-Даби', 'Гран-приі', 'Яс Марина. 2026 маусымының соңғы кезеңі — прожектор жарығында.', 'Апта соңының кестесі', 'Трасса мен телеметрия', 'Абу-Даби'),
      sl('2026 жылғы әлем чемпионы', 'Кими', 'Антонелли', 'Формула-1 тарихындағы ең жас чемпион — 20 жас 68 күн. Атақ Мехикода мерзімінен бұрын алынды.', 'Маусымы сандармен', '2026 жарыстары', 'Чемпион'),
      sl('Кезең қайталауы · 27–29 қараша', 'Катар', 'Гран-приі', 'Лусаил. Әр айналым трасса картасында — позициялар, пит-стоптар және телеметрия.', 'Қайталауды көру', 'Нәтижелер', 'Катар'),
    ],
    ticker: ['Кими Антонелли — 2026 жылғы әлем чемпионы', 'Абу-Даби: 58 айналым', 'Трасса ұзындығы — 5,281 км', 'Айналым рекорды — 1:26.103 (2021)', 'Яс Маринадағы алғашқы Гран-при — 2009', 'Үшінші орын үшін күрес: үшеуіне 8 ұпай'],
    weekendK: 'Абу-Даби · Яс Марина', weekend: 'Апта соңының кестесі',
    days: [['04', 'жел · жм', '1-жаттығу · 2-жаттығу'], ['05', 'жел · сн', '3-жаттығу · Іріктеу'], ['06', 'жел · жс', 'Жарыс']],
    seasonK: '2026 маусымы', standings: 'Жеке есеп', pts: 'ұпай — Кими Антонеллидің маусымдағы нәтижесі', after: 'Катар Гран-приінен кейін', all: 'Толық есеп',
    champ: 'Атақ Мехикода-ақ шешілді. Абу-Дабиде үшінші орын ойналады: Рассел, Хэмилтон және Норрис арасы — небәрі сегіз ұпай.',
    featT: 'Әр жарысты талдау', featS: 'Айналымдарды салыстырыңыз, стратегияны бақылаңыз және жарыстарды қайта қараңыз — 2018 жылдан бергі әр сессия бойынша.', open: 'Ашу',
    feats: [['Телеметрия', 'Жылдамдық, газ, тежегіш және берілістер — айналымға қарсы айналым.'], ['Жарыс қайталауы', 'Болидтер трасса картасында: озулар, пит-стоптар, сейфти-кар.'], ['Шиналар мен стратегия', 'Әр пилоттың стинттері мен бокстағы уақыты.'], ['Күнтізбе', 'Маусымның барлық кезеңдері мен сессия хаттамалары.']],
    shopK: 'Паддок-шоп', shopT: 'Команда киімдері', shopS: 'Ресми мерч нақты бағамен. Тапсырыс бірден рәсімделеді — төлемсіз.', catalog: 'Барлық каталог', add: 'Себетке',
  },
  en: {
    slides: [
      sl('Season finale · 4–6 December', 'Abu Dhabi', 'Grand Prix', 'Yas Marina. The last round of 2026 — under the floodlights.', 'Weekend schedule', 'Track & telemetry', 'Abu Dhabi'),
      sl('2026 World Champion', 'Kimi', 'Antonelli', 'The youngest champion in Formula 1 history — 20 years and 68 days. Title sealed early, in Mexico City.', 'His season in numbers', 'All 2026 races', 'Champion'),
      sl('Race replay · 27–29 November', 'Qatar', 'Grand Prix', 'Lusail. Every lap on the track map — positions, pit stops and telemetry.', 'Watch the replay', 'Results', 'Qatar'),
    ],
    ticker: ['Kimi Antonelli — 2026 World Champion', 'Abu Dhabi: 58 laps', 'Track length — 5.281 km', 'Lap record — 1:26.103 (2021)', 'First Yas Marina Grand Prix — 2009', 'Fight for P3: 8 points between three drivers'],
    weekendK: 'Abu Dhabi · Yas Marina', weekend: 'Weekend schedule',
    days: [['04', 'Dec · Fri', 'Practice 1 · Practice 2'], ['05', 'Dec · Sat', 'Practice 3 · Qualifying'], ['06', 'Dec · Sun', 'Race']],
    seasonK: 'Season 2026', standings: 'Drivers’ standings', pts: 'points for Kimi Antonelli this season', after: 'After the Qatar Grand Prix', all: 'Full standings',
    champ: 'The title was settled in Mexico City. Third place goes down to Abu Dhabi: Russell, Hamilton and Norris are separated by just eight points.',
    featT: 'Every race, taken apart', featS: 'Compare laps, follow strategy and rewatch races — for every session since 2018.', open: 'Open',
    feats: [['Telemetry', 'Speed, throttle, brake and gears — lap against lap.'], ['Race replay', 'Cars on the track map: overtakes, pit stops, safety car.'], ['Tyres & strategy', 'Every driver’s stints and time in the pits.'], ['Calendar', 'Every round of the season and every session result.']],
    shopK: 'Paddock shop', shopT: 'Team kit', shopS: 'Official merch at real prices. Orders are placed instantly — no payment.', catalog: 'Full catalogue', add: 'Add to cart',
  },
}

// куда ведут кнопки слайдов и карточки разделов
const SLIDE_LINKS: [string, string][] = [['/calendar', '/telemetry'], ['/results', '/calendar'], ['/replays', '/results']]
const FEAT_LINKS = ['/telemetry', '/replays', '/telemetry', '/calendar']
const FEAT_ILLS = [
  'M0 20 L40 18 L58 72 L72 76 L90 30 L140 18 L156 60 L168 64 L184 26 L220 20',
  'M30 70 L50 20 Q54 10 66 12 L150 22 Q166 24 172 14 L184 8 Q196 4 200 16 L206 44 Q208 58 194 60 L120 70 Q100 72 96 80 L40 82 Q26 82 30 70 Z',
  'M0 30 H70 M78 30 H160 M168 30 H220 M0 60 H110 M118 60 H220',
  'M10 20 H40 M60 20 H90 M110 20 H140 M160 20 H190 M10 50 H40 M60 50 H90 M110 50 H140 M160 50 H190 M10 80 H40 M60 80 H90',
]
const SHOWCASE = ['mer-cap-25', 'fer-tee-25', 'mcl-hood-25', 'rbr-hood-25']

const css = `
.page-home .ht{font-size:108px}
@media (max-width:820px){.page-home .ht{font-size:40px!important}.page-home .hh{min-height:0!important}.page-home .hc{padding-top:44px!important;min-height:0!important}
.page-home .ha{opacity:.35}.page-home .cdv{font-size:30px!important}.page-home .wk{border-left:0!important;border-top:1px solid #1C1C1F;padding:22px 0!important}
.page-home .wk0{padding:32px 0 8px!important}.page-home .big{font-size:64px!important}}`

function Hero() {
  const L = useT(T)
  const reduce = useReducedMotion()
  const [slide, setSlide] = useState(0)
  const [playing, setPlaying] = useState(!reduce)
  const [m, setM] = useState({ x: 0.62, y: 0.45 })
  const raf = useRef(0)
  const s = L.slides[slide]
  const motion = playing && !reduce

  const onMove = (e: MouseEvent<HTMLElement>) => {
    if (reduce) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(() => setM({ x, y }))
  }

  return (
    <section aria-label={s.kicker} onMouseMove={onMove} className="hh"
      style={{ position: 'relative', minHeight: 800, overflow: 'hidden', background: '#0D0E10', borderBottom: '1px solid var(--line)' }}>
      {/* арт-слой: позже здесь фото/видео этапа (загружает владелец, с правами) */}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        {[[32, '22vw', 0.16, 0], [56, '32vw', 0.22, 1.3], [72, '16vw', 0.12, 2.4]].map(([top, w, o, delay], i) => (
          <span key={i} className="sk" style={{ position: 'absolute', top: top + '%', left: 0, width: w as string, height: 1, background: 'linear-gradient(90deg,transparent,#F2F2F0)', opacity: o as number, animationDelay: delay + 's', animationPlayState: motion ? 'running' : 'paused' }} />
        ))}
      </div>
      <div className="ha" aria-hidden="true" style={{ position: 'absolute', inset: 0, transform: reduce ? 'none' : `translate3d(${((0.5 - m.x) * 16).toFixed(1)}px,${((0.5 - m.y) * 10).toFixed(1)}px,0)`, transition: 'transform .9s var(--ease-out)' }}>
        {slide !== 2 && <TrackArt key="t1" d={TRACK_PATH} playing={motion} className="fd" style={{ position: 'absolute', right: '-2%', top: 72, width: '68%', height: '86%' }} />}
        {slide === 2 && <TrackArt key="t2" d={TRACK_PATH_2} playing={motion} className="fd" style={{ position: 'absolute', right: 0, top: 72, width: '66%', height: '86%' }} />}
      </div>

      <Header variant="hero" />

      <div className="wrap hc" style={{ position: 'relative', zIndex: 4, padding: '152px 40px 0', minHeight: 520 }}>
        {/* key={slide} — блок перемонтируется и анимация появления проигрывается заново */}
        <div key={slide} style={{ maxWidth: 980 }}>
          <div className="r1 kicker">{s.kicker}</div>
          <h1 className="ht w" style={{ margin: '24px 0 0', fontWeight: 600, lineHeight: 0.95, letterSpacing: '-.035em' }}>
            <span style={{ display: 'block', overflow: 'hidden', paddingBottom: '.04em' }}><span className="ln" style={{ display: 'inline-block' }}>{s.l1}</span></span>
            <span style={{ display: 'block', overflow: 'hidden', paddingBottom: '.04em' }}><span className="ln" style={{ display: 'inline-block', animationDelay: '.12s', color: slide === 1 ? 'var(--best)' : 'var(--text)' }}>{s.l2}</span></span>
          </h1>
          <p className="r4" style={{ margin: '28px 0 0', maxWidth: 460, fontSize: 18, fontWeight: 400, color: 'var(--text2)' }}>{s.sub}</p>
          <div className="r4" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 36 }}>
            <Link href={SLIDE_LINKS[slide][0]} className="btn">{s.cta1} <span aria-hidden="true">→</span></Link>
            <Link href={SLIDE_LINKS[slide][1]} className="btn-ghost">{s.cta2}</Link>
          </div>
        </div>
      </div>

      <div style={{ position: 'relative', zIndex: 4, marginTop: 56, borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)', overflow: 'hidden', background: 'rgba(10,10,11,.55)' }}>
        <div className="mq" style={{ display: 'flex', width: 'max-content', gap: '0 32px', paddingLeft: 32, animationPlayState: motion ? 'running' : 'paused' }}>
          {L.ticker.concat(L.ticker).map((t, i) => (
            <span key={i} aria-hidden={i >= L.ticker.length} style={{ display: 'inline-flex', alignItems: 'center', gap: 16, padding: '12px 0', whiteSpace: 'nowrap', fontSize: 13, color: 'var(--text2)' }}>
              <span style={{ width: 4, height: 4, borderRadius: 2, background: 'var(--text3)' }} />{t}
            </span>
          ))}
        </div>
      </div>

      <div className="wrap" style={{ position: 'relative', zIndex: 4, padding: '28px 40px 32px', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '28px 56px' }}>
        <div style={{ flex: '1 1 520px', display: 'flex', gap: 20, alignItems: 'flex-end' }}>
          {L.slides.map((x, i) => {
            const active = i === slide
            return (
              <button key={i} onClick={() => setSlide(i)} aria-current={active} style={{ flex: 1, minHeight: 44, padding: 0, border: 0, background: 'transparent', color: active ? 'var(--text)' : 'var(--text3)', textAlign: 'left', cursor: 'pointer', font: '500 12px var(--font)', transition: 'color .3s' }}>
                <span style={{ display: 'block', marginBottom: 12 }}>{x.rail}</span>
                <span style={{ position: 'relative', display: 'block', height: 2, background: '#2A2B2F', overflow: 'hidden' }}>
                  <span style={{ position: 'absolute', inset: 0, background: 'var(--text)', opacity: i < slide || (active && reduce) ? 1 : 0 }} />
                  {active && !reduce && (
                    <span key={slide} className="seg" onAnimationEnd={() => setSlide((slide + 1) % L.slides.length)}
                      style={{ position: 'absolute', inset: 0, background: 'var(--text)', transformOrigin: 'left', animationPlayState: playing ? 'running' : 'paused' }} />
                  )}
                </span>
              </button>
            )
          })}
          <button onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Play'} className="icon-btn" style={{ flex: 'none' }}>
            {playing
              ? <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><rect x="1.5" y="1" width="3" height="10" fill="currentColor" /><rect x="7.5" y="1" width="3" height="10" fill="currentColor" /></svg>
              : <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M2.5 1l8 5-8 5z" fill="currentColor" /></svg>}
          </button>
        </div>
        <Countdown to={NEXT_RACE_START} />
      </div>
    </section>
  )
}

export default function Home() {
  const L = useT(T)
  const { lang } = useLang()
  const shop = useShop()
  const en = lang === 'en' ? 1 : 0
  const products = SHOWCASE.map((sku) => shop.catalog?.results.find((p) => p.sku === sku)).filter((p) => !!p)

  return (
    <div className="page-home">
      <style>{css}</style>
      <Hero />
      <main className="wrap">
        {/* WEEKEND */}
        <section style={{ display: 'flex', flexWrap: 'wrap', borderBottom: '1px solid var(--line)' }}>
          <div className="rv wk0" style={{ flex: '1 1 260px', padding: '44px 40px 44px 0' }}>
            <div className="label">{L.weekendK}</div>
            <div className="w" style={{ marginTop: 8, fontWeight: 500, fontSize: 22, letterSpacing: '-.01em' }}>{L.weekend}</div>
          </div>
          {L.days.map(([n, m, s]) => (
            <div key={n} className="rv wk" style={{ flex: '1 1 220px', padding: '44px 32px', borderLeft: '1px solid var(--line)' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
                <span className="w" style={{ fontWeight: 600, fontSize: 54, lineHeight: 1, letterSpacing: '-.04em', color: 'var(--text)' }}>{n}</span>
                <span style={{ fontSize: 13, color: 'var(--text3)' }}>{m}</span>
              </div>
              <div style={{ marginTop: 16, fontSize: 15, color: 'var(--text2)' }}>{s}</div>
            </div>
          ))}
        </section>

        {/* SEASON */}
        <section style={{ padding: '140px 0 0', display: 'flex', flexWrap: 'wrap', gap: '56px 96px', alignItems: 'flex-start' }}>
          <div className="rv" style={{ flex: '1 1 380px' }}>
            <div className="label">{L.seasonK}</div>
            <h2 className="h2 w" style={{ marginTop: 16 }}>{L.standings}</h2>
            <div style={{ marginTop: 56, display: 'flex', alignItems: 'flex-end', gap: 18 }}>
              <span className="big w" style={{ fontWeight: 600, fontSize: 132, lineHeight: 0.8, letterSpacing: '-.05em' }}>{STANDINGS[0].pts}</span>
              <span style={{ paddingBottom: 6, fontSize: 14, color: 'var(--text2)', maxWidth: 180 }}>{L.pts}</span>
            </div>
            <p style={{ margin: '28px 0 0', maxWidth: 380, color: 'var(--text2)', fontWeight: 400 }}>{L.champ}</p>
          </div>
          <div style={{ flex: '1.3 1 520px', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingBottom: 16, borderBottom: '1px solid var(--text)', fontSize: 12, color: 'var(--text3)' }}>
              <span>{L.after}</span><Link className="u" href="/results" style={{ color: 'var(--text)' }}>{L.all} →</Link>
            </div>
            {STANDINGS.map((d, i) => {
              const c = TEAMS[d.team].color
              return (
                <div key={d.last[1]} className="rv" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 20, padding: '24px 0', borderBottom: '1px solid var(--line)' }}>
                  <span className="gr" aria-hidden="true" style={{ position: 'absolute', left: 0, bottom: -1, height: 1, width: (d.pts / STANDINGS[0].pts * 100).toFixed(1) + '%', background: c }} />
                  <span className="w" style={{ width: 36, fontWeight: 500, fontSize: 20, color: i === 0 ? 'var(--best)' : 'var(--text3)' }}>{p2(i + 1)}</span>
                  <span style={{ width: 4, height: 32, background: c }} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontWeight: 400, color: 'var(--text2)' }}>{d.first[en]}</span>{' '}
                    <span className="w" style={{ fontWeight: 500, letterSpacing: '-.01em' }}>{d.last[en]}</span>
                    <span className="hs" style={{ marginLeft: 14, fontSize: 13, color: 'var(--text3)' }}>{TEAMS[d.team].name}</span>
                  </span>
                  <span className="w" style={{ fontWeight: 500, fontSize: 20 }}>{d.pts}</span>
                </div>
              )
            })}
          </div>
        </section>

        {/* FEATURES */}
        <section style={{ padding: '160px 0 0' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '20px 64px', marginBottom: 56 }}>
            <h2 className="h2 w rv" style={{ maxWidth: 760 }}>{L.featT}</h2>
            <p className="rv" style={{ margin: 0, maxWidth: 380, color: 'var(--text2)', fontWeight: 400 }}>{L.featS}</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', borderTop: '1px solid var(--text)' }}>
            {L.feats.map(([t, s], i) => (
              <Link key={i} className="feat rv" href={FEAT_LINKS[i]} style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '36px 32px 44px 0', borderBottom: '1px solid var(--line)' }}>
                <span style={{ fontSize: 12, color: 'var(--text3)' }}>{p2(i + 1)}</span>
                <svg aria-hidden="true" viewBox="0 0 220 90" style={{ width: '100%', maxWidth: 240, height: 90 }}><path className="ill" d={FEAT_ILLS[i]} fill="none" stroke="#5A5B61" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'stroke .3s' }} /></svg>
                <span className="w" style={{ fontWeight: 500, fontSize: 22, letterSpacing: '-.015em', lineHeight: 1.1 }}>{t}</span>
                <span style={{ color: 'var(--text2)', fontWeight: 400, fontSize: 15 }}>{s}</span>
                <span style={{ marginTop: 'auto', fontSize: 14, fontWeight: 500 }}>{L.open} <span className="arr" aria-hidden="true">→</span></span>
              </Link>
            ))}
          </div>
        </section>

        {/* SHOP */}
        <section style={{ padding: '160px 0 0' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '20px 64px', marginBottom: 48 }}>
            <div>
              <div className="rv label">{L.shopK}</div>
              <h2 className="h2 w rv" style={{ marginTop: 16 }}>{L.shopT}</h2>
            </div>
            <div className="rv" style={{ maxWidth: 380 }}>
              <p style={{ margin: '0 0 14px', color: 'var(--text2)', fontWeight: 400 }}>{L.shopS}</p>
              <Link className="u" href="/shop" style={{ fontWeight: 500 }}>{L.catalog} →</Link>
            </div>
          </div>
          <div className="pg" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: '48px 20px' }}>
            {products.map((p) => {
              const t = TEAMS[p.team]
              return (
                <article key={p.sku} className="prod rv" style={{ display: 'flex', flexDirection: 'column' }}>
                  <div style={{ aspectRatio: '4/5', overflow: 'hidden', background: '#131316', position: 'relative', borderRadius: 'var(--r-card)' }}>
                    <div className="pi" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg aria-hidden="true" viewBox="0 0 64 64" style={{ width: '44%', height: 'auto' }}><path d={iconOf(p.sku, p.category)} fill="none" stroke="#8E8E8A" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" /></svg>
                    </div>
                    <span style={{ position: 'absolute', left: 16, top: 16, fontSize: 12, color: 'var(--text3)' }}>{t.name}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginTop: 16 }}>
                    <span style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.35 }}>{p.name}</span>
                    <span className="w" style={{ fontWeight: 500, fontSize: 17, whiteSpace: 'nowrap' }}>{shop.money(Number(p.price))}</span>
                  </div>
                  {/* у одежды нужен размер — выбираем его в каталоге */}
                  {p.sizes.length
                    ? <Link href="/shop" className="bt" style={{ alignSelf: 'flex-start', marginTop: 16, height: 44, padding: '0 20px', border: '1px solid var(--line3)', borderRadius: 'var(--r-ctl)', display: 'inline-flex', alignItems: 'center', fontSize: 14, fontWeight: 500 }}>{L.add}</Link>
                    : <button className="bt" onClick={() => shop.add(p)} style={{ alignSelf: 'flex-start', marginTop: 16, height: 44, padding: '0 20px', border: '1px solid var(--line3)', background: 'transparent', color: 'var(--text)', fontWeight: 500, fontSize: 14, cursor: 'pointer' }}>{L.add}</button>}
                </article>
              )
            })}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
