import { useState } from 'react'
import { Countdown } from '../components/Countdown'
import { Footer, Header } from '../components/Layout'
import { Pick } from '../components/Pick'
import { TrackArt } from '../components/TrackArt'
import { LOCALE, KIND, teamColor } from '../data/kinds'
import { TRACK_PATH } from '../data/season2026'
import { f1, type F1Event } from '../api'
import { p2, useLoad, useReducedMotion } from '../hooks'
import { useLang, useT, type Dict } from '../i18n'
import { Link } from '../router'

type Filter = 'all' | 'done' | 'next' | 'sprint'
const T: Dict<{
  kicker: string; title: string; st: string[]; stripA: string; stripL: string; stripR: string; nextK: string
  allRounds: string; filterA: string; f: string[]; sprint: string; winner: string; nextL: string
  empty: string; noData: string; failed: string; loading: string; year: string; months: string[]; mon: string[]; round: string
}> = {
  ru: { kicker: 'Сезон', title: 'Календарь', st: ['Этапов', 'Позади', 'Победителей', 'Спринтов'],
    stripA: 'Сезон по этапам в цветах команд-победителей', stripL: 'Первый этап', stripR: 'Последний этап', round: 'Раунд',
    nextK: 'Следующий этап', allRounds: 'Все этапы', filterA: 'Фильтр этапов', f: ['Все', 'Прошедшие', 'Впереди', 'Спринты'],
    sprint: 'Спринт', winner: 'Победитель', nextL: 'Следующий', empty: 'Нет этапов по этому фильтру.',
    noData: 'В базе пока нет календаря этого сезона. Загрузите его в админке: «Данные F1» → «Загрузить календарь».', failed: 'Не удалось получить календарь. Попробуйте обновить страницу.', loading: 'Загружаю…', year: 'Сезон',
    months: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
    mon: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'] },
  kz: { kicker: 'Маусым', title: 'Күнтізбе', st: ['Кезең', 'Өтті', 'Жеңімпаз', 'Спринт'],
    stripA: 'Маусым кезеңдері жеңімпаз командалардың түсімен', stripL: 'Бірінші кезең', stripR: 'Соңғы кезең', round: 'Раунд',
    nextK: 'Келесі кезең', allRounds: 'Барлық кезеңдер', filterA: 'Кезең сүзгісі', f: ['Барлығы', 'Өткен', 'Алда', 'Спринттер'],
    sprint: 'Спринт', winner: 'Жеңімпаз', nextL: 'Келесі', empty: 'Бұл сүзгі бойынша кезең жоқ.',
    noData: 'Базада бұл маусымның күнтізбесі әлі жоқ. Оны әкімшілікте жүктеңіз: «F1 деректері» → «Күнтізбені жүктеу».', failed: 'Күнтізбені алу мүмкін болмады. Бетті жаңартып көріңіз.', loading: 'Жүктелуде…', year: 'Маусым',
    months: ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан'],
    mon: ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел'] },
  en: { kicker: 'Season', title: 'Calendar', st: ['Rounds', 'Completed', 'Winners', 'Sprints'],
    stripA: 'The season round by round, in the winning team’s colour', stripL: 'First round', stripR: 'Last round', round: 'Round',
    nextK: 'Next up', allRounds: 'All rounds', filterA: 'Filter rounds', f: ['All', 'Completed', 'Upcoming', 'Sprints'],
    sprint: 'Sprint', winner: 'Winner', nextL: 'Next', empty: 'No rounds match this filter.',
    noData: 'This season’s calendar is not in the database yet. Load it in the admin: “F1 data” → “Load calendar”.', failed: 'Could not load the calendar. Try refreshing the page.', loading: 'Loading…', year: 'Season',
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    mon: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] },
}

const css = `
.page-cal .ht{font-size:120px}
@media (max-width:820px){.page-cal .ht{font-size:40px!important}.page-cal .h2{font-size:34px!important}.page-cal .nb{padding:28px 20px!important}
.page-cal .na{min-height:240px!important}.page-cal .rn{font-size:19px!important}.page-cal .sg{gap:3px!important}}`

const today = () => new Date().toISOString().slice(0, 10)
type Row = { e: F1Event; status: 'done' | 'next' | 'later'; month: number; round: string; dates: string; raceAt: number | null }

export default function Calendar() {
  const L = useT(T)
  const { lang } = useLang()
  const reduce = useReducedMotion()
  const [filter, setFilter] = useState<Filter>('all')
  const [year, setYear] = useState<number | undefined>(() => Number(new URLSearchParams(window.location.search).get('year')) || undefined)
  const years = useLoad(f1.years, [])
  const cal = useLoad(() => f1.calendar(year), [year])
  const events = cal.data?.events ?? []
  const shownYear = cal.data?.year ?? year

  const now = today()
  const nextIdx = events.findIndex((e) => e.date >= now)
  const rows: Row[] = events.map((e, i) => {
    const m = Number(e.date.slice(5, 7)) - 1, day = Number(e.date.slice(8, 10))
    const first = e.sessions.find((x) => x.starts_at)?.starts_at
    const fd = first ? new Date(first) : null
    const fm = fd ? fd.getUTCMonth() : m, fday = fd ? fd.getUTCDate() : day
    const dates = fday === day && fm === m ? `${p2(day)} ${L.mon[m]}` : fm === m ? `${p2(fday)}–${p2(day)} ${L.mon[m]}` : `${p2(fday)} ${L.mon[fm]} – ${p2(day)} ${L.mon[m]}`
    const race = e.sessions.find((x) => x.kind === 'R')?.starts_at
    return { e, month: m, round: 'R' + p2(e.round), dates, raceAt: race ? Date.parse(race) : null, status: i === nextIdx ? 'next' : i < (nextIdx < 0 ? events.length : nextIdx) ? 'done' : 'later' }
  })
  const isSprint = (r: Row) => r.e.format.includes('sprint')
  const FILTERS: [Filter, (r: Row) => boolean][] = [['all', () => true], ['done', (r) => r.status === 'done'], ['next', (r) => r.status === 'next'], ['sprint', isSprint]]
  const stats = [rows.length, rows.filter((r) => r.status === 'done').length, new Set(rows.map((r) => r.e.winner?.abbr).filter(Boolean)).size, rows.filter(isSprint).length]
  const fn = FILTERS.find(([id]) => id === filter)![1]
  const shown = rows.filter(fn)
  const next = rows.find((r) => r.status === 'next')
  const loc = LOCALE[lang]
  const dayFmt = (iso: string) => new Date(iso).toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
  const li = lang === 'en' ? 2 : lang === 'kz' ? 1 : 0
  // сессии следующего этапа, сгруппированные по дням
  const days = new Map<string, string[]>()
  for (const x of next?.e.sessions ?? []) if (x.starts_at) days.set(dayFmt(x.starts_at), [...(days.get(dayFmt(x.starts_at)) ?? []), KIND[x.kind]?.[li] ?? x.label])
  const sessRows = [...days.entries()]
  const place = (e: F1Event) => [e.location, e.country].filter(Boolean).join(', ')

  return (
    <div className="page-cal">
      <style>{css}</style>
      <Header />
      <main className="wrap">
        <section style={{ padding: '88px 0 0', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '40px 64px' }}>
          <div>
            <div className="r1 kicker">{L.kicker} {shownYear ?? ''}</div>
            <h1 className="ht w r2" style={{ margin: '22px 0 0', fontWeight: 600, lineHeight: 0.9, letterSpacing: '-.04em' }}>{L.title}</h1>
            <div className="r3" style={{ marginTop: 28 }}>
              <Pick label={L.year} value={shownYear ?? ''} onChange={(v) => { setYear(Number(v)); setFilter('all'); window.history.replaceState(null, '', '?year=' + v) }}
                options={(years.data?.years ?? (shownYear ? [shownYear] : [])).map((y) => [y, String(y)])} />
            </div>
          </div>
          <dl className="r3" style={{ display: 'flex', flexWrap: 'wrap', gap: '24px 48px', margin: 0 }}>
            {stats.map((v, i) => (
              <div key={i}><dt style={{ fontSize: 12, color: 'var(--text3)' }}>{L.st[i]}</dt><dd className="w" style={{ margin: '6px 0 0', fontWeight: 600, fontSize: 44, lineHeight: 1, letterSpacing: '-.04em' }}>{v}</dd></div>
            ))}
          </dl>
        </section>

        {(cal.loading || cal.error || !rows.length) && (
          <p role="status" style={{ padding: '72px 0 24px', color: 'var(--text3)', maxWidth: 560 }}>{cal.loading ? L.loading : cal.error ? L.failed : L.noData}</p>
        )}

        {/* полоса сезона: столбик на этап в цвете команды-победителя */}
        {rows.length > 0 && (
          <section aria-label={L.stripA} style={{ padding: '56px 0 0' }}>
            <div className="sg" style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 84 }}>
              {rows.map((x, i) => {
                const nx = x.status === 'next'
                return <span key={i} className="bar gw" title={`${x.round} · ${x.e.name}${x.e.winner ? ' — ' + x.e.winner.name : ''}`}
                  style={{ flex: 1, height: nx ? '100%' : '70%', background: nx ? 'transparent' : x.e.winner ? teamColor(x.e.winner.color) : 'var(--line)', border: nx ? '1.5px dashed #E10600' : 0, animationDelay: (i * 0.03).toFixed(2) + 's' }} />
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginTop: 12, fontSize: 12, color: 'var(--text3)' }}><span>{L.stripL} · {rows[0].e.name}</span><span>{L.stripR} · {rows[rows.length - 1].e.name}</span></div>
          </section>
        )}

        {/* следующий этап */}
        {next && (
          <section aria-label={L.nextK} style={{ marginTop: 72, position: 'relative', overflow: 'hidden', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 'var(--r-block)', display: 'flex', flexWrap: 'wrap' }}>
            <div className="nb" style={{ flex: '1 1 440px', padding: '48px 48px 44px', position: 'relative', zIndex: 2 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, fontWeight: 500, color: 'var(--accent)' }}><span style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--accent)' }} />{L.nextK} · {L.round} {next.e.round}</div>
              <h2 className="h2 w" style={{ marginTop: 18, fontSize: 64, lineHeight: 0.92, letterSpacing: '-.04em' }}>{next.e.name}</h2>
              <div style={{ marginTop: 12, fontSize: 16, color: 'var(--text2)' }}>{place(next.e)} · {next.dates}</div>
              {next.raceAt != null && <div style={{ marginTop: 40 }}><Countdown to={next.raceAt} size={44} /></div>}
              {sessRows.length > 0 && (
                <div style={{ marginTop: 40, borderTop: '1px solid var(--line2)' }}>
                  {sessRows.map(([d, s], i) => (
                    <div key={d} style={{ display: 'flex', gap: 24, padding: '14px 0', borderBottom: '1px solid var(--line)', fontSize: 15 }}>
                      <span style={{ width: 96, color: 'var(--text3)', fontSize: 12, paddingTop: 2 }}>{d}</span>
                      <span style={{ color: i === sessRows.length - 1 ? 'var(--text)' : 'var(--text2)' }}>{s.join(' · ')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="na" aria-hidden="true" style={{ flex: '1 1 420px', minHeight: 420, position: 'relative' }}>
              <TrackArt d={TRACK_PATH} cars={false} playing={!reduce} road="#24252A" preserve="xMidYMid meet" style={{ position: 'absolute', inset: 24, width: 'calc(100% - 48px)', height: 'calc(100% - 48px)' }} />
            </div>
          </section>
        )}

        {/* фильтры */}
        {rows.length > 0 && (
          <section style={{ marginTop: 104, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 24 }}>
            <h2 className="h2 w" style={{ fontSize: 44 }}>{L.allRounds}</h2>
            <div role="group" aria-label={L.filterA} style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 28px' }}>
              {FILTERS.map(([id, f], i) => {
                const on = filter === id
                const cnt = rows.filter(f).length
                return (
                  <button key={id} onClick={() => setFilter(id)} aria-pressed={on} style={{ position: 'relative', height: 44, padding: 0, border: 0, background: 'transparent', color: on ? 'var(--text)' : 'var(--text3)', font: '500 14px var(--font)', cursor: 'pointer', transition: 'color .3s' }}>
                    {L.f[i]} <span style={{ color: 'var(--text3)', fontSize: 12 }}>{cnt}</span>
                    <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 8, height: 1, background: 'var(--accent)', transform: `scaleX(${on ? 1 : 0})`, transformOrigin: 'left', transition: 'transform .4s var(--ease)' }} />
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {/* список по месяцам */}
        {rows.length > 0 && (
          <section style={{ marginTop: 24, borderTop: '1px solid var(--text)' }}>
            {shown.map((x, i) => {
              const newMonth = i === 0 || shown[i - 1].month !== x.month
              const w = x.e.winner
              const raceId = x.e.sessions.find((s) => s.kind === 'R' && s.loaded)?.id
              const href = raceId ? '/results?s=' + raceId : undefined
              const body = (
                <>
                  <span className="w" style={{ width: 56, fontWeight: 500, fontSize: 15, color: x.status === 'next' ? 'var(--accent)' : 'var(--text3)' }}>{x.round}</span>
                  <span style={{ width: 116, fontSize: 13, color: 'var(--text2)' }}>{x.dates}</span>
                  <span style={{ flex: '1 1 300px', minWidth: 0 }}>
                    <span style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px 14px' }}>
                      <span className="w rn" style={{ fontWeight: 600, fontSize: 26, lineHeight: 1.05, letterSpacing: '-.025em' }}>{x.e.name}</span>
                      {isSprint(x) && <span style={{ fontSize: 12, color: 'var(--text3)' }}>{L.sprint}</span>}
                    </span>
                    <span style={{ display: 'block', marginTop: 4, fontSize: 14, color: 'var(--text3)' }}>{place(x.e)}</span>
                  </span>
                  <span style={{ flex: '0 1 280px', minWidth: 200, display: 'flex', alignItems: 'center', gap: 14 }}>
                    <span style={{ width: 4, height: 32, background: x.status === 'next' ? 'var(--accent)' : teamColor(w?.color) }} />
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 12, color: 'var(--text3)' }}>{x.status === 'next' ? L.nextL : L.winner}</span>
                      <span style={{ display: 'block', fontWeight: 600, fontSize: 15, color: x.status === 'next' ? 'var(--accent)' : w ? 'var(--text)' : 'var(--text3)' }}>{x.status === 'next' ? dayFmt(x.e.date) : w ? w.name : '—'} <span style={{ fontWeight: 400, color: 'var(--text3)' }}>{w?.team}</span></span>
                    </span>
                  </span>
                  <span className="arr" aria-hidden="true" style={{ width: 24, color: 'var(--text3)', fontSize: 18 }}>{href ? '→' : ''}</span>
                </>
              )
              const rowStyle = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 28px', padding: '22px 16px 22px 0', borderBottom: '1px solid var(--line)', opacity: x.status === 'later' ? 0.7 : 1 } as const
              return (
                <div key={x.e.round}>
                  {newMonth && <div className="rv w" style={{ padding: '36px 0 12px', fontWeight: 500, fontSize: 13, color: 'var(--text3)' }}>{L.months[x.month]}</div>}
                  {href ? <Link className="row rv" href={href} style={rowStyle}>{body}</Link> : <div className="rv" style={rowStyle}>{body}</div>}
                </div>
              )
            })}
            {!shown.length && <p style={{ padding: '48px 0', color: 'var(--text3)' }}>{L.empty}</p>}
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}
