/* «Данные F1»: календарь сезона и загрузка сессий из FastF1. Грузится одна сессия за раз, прогресс — шагами.
   Сама загрузка идёт на сервере отдельным процессом; здесь только запускаем и опрашиваем статус. */
import { useCallback, useEffect, useState } from 'react'
import { admin, ApiError, type F1Data, type F1Session, type Source, type Sources } from '../api'
import { Empty, Head, LoadError, Spin, stamp, type Toast } from './ui'

const STATUS: Record<F1Session['status'], [string, string]> = {
  new: ['Не загружена', '#B5B5B1'], loading: ['Загружается', '#E0A84B'], loaded: ['Загружена', '#39D98A'], error: ['Ошибка', '#E5484D'],
}
const SRC: Record<string, string> = { fastf1: 'FastF1', openf1: 'OpenF1' }
const SOURCE_ROWS: [keyof Sources, string][] = [['calendar', 'Календарь'], ['results', 'Результаты и круги'], ['telemetry', 'Телеметрия']]
// откуда взята загруженная сессия: у старых загрузок источник не записан
const origin = (s: F1Session) => !s.results_source ? (s.has_telemetry ? 'с телеметрией' : 'без телеметрии')
  : !s.telemetry_source ? SRC[s.results_source] + ' · без телеметрии'
  : s.telemetry_source === s.results_source ? SRC[s.results_source] + ' · с телеметрией'
  : 'результаты ' + SRC[s.results_source] + ', телеметрия ' + SRC[s.telemetry_source]
const FIRST_YEAR = 2018 // раньше FastF1 не отдаёт хронометраж и телеметрию
const message = (e: unknown, fallback: string) => (e instanceof ApiError && (e.details as { message?: string } | null)?.message) || fallback

export default function DataF1({ toast }: { toast: Toast }) {
  const [data, setData] = useState<F1Data | null>(null)
  const [err, setErr] = useState(false)
  const [telemetry, setTelemetry] = useState(true)
  const [pending, setPending] = useState<Record<number, number>>({}) // id → когда нажали; ждём, пока сервер займёт загрузку
  const [seasonBusy, setSeasonBusy] = useState(false)
  const [pick, setPick] = useState(2025)
  const now = new Date().getFullYear()

  const load = useCallback((year?: number) => {
    admin.data(year).then((d) => { setData(d); setErr(false); if (d.year) setPick(d.year) }).catch(() => setErr(true))
  }, [])
  useEffect(() => load(), [load])

  const sessions = data?.events.flatMap((e) => e.sessions) ?? []
  const running = sessions.some((s) => s.status === 'loading') || Object.keys(pending).length > 0

  // пока что-то грузится — раз в 2,5 с спрашиваем статус
  const year = data?.year ?? undefined
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => load(year), 2500)
    return () => clearInterval(t)
  }, [running, load, year])

  // «Запускаю…» заканчивается, когда сервер занял сессию; если за 20 с не занял — процесс не стартовал
  useEffect(() => {
    const ids = Object.keys(pending).map(Number)
    if (!ids.length) return
    const left = ids.filter((id) => sessions.find((s) => s.id === id)?.status !== 'loading' && Date.now() - pending[id] < 20_000)
    if (left.length === ids.length) return
    if (!sessions.some((s) => s.status === 'loading') && left.length < ids.length) toast('Загрузка не началась — смотрите статус сессии')
    setPending(Object.fromEntries(left.map((id) => [id, pending[id]])))
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = async (s: F1Session) => {
    setPending((p) => ({ ...p, [s.id]: Date.now() }))
    try { await admin.loadSession(s.id, telemetry) } catch (e) {
      setPending((p) => { const { [s.id]: _, ...rest } = p; return rest })
      toast(message(e, 'Не удалось запустить загрузку'))
    }
  }

  const setSource = async (key: keyof Sources, value: Source) => {
    if (!data) return
    const before = data.sources
    setData({ ...data, sources: { ...before, [key]: value } }) // сразу показываем выбор, при ошибке вернём
    try { await admin.setSources({ [key]: value }) } catch { setData((d) => d && { ...d, sources: before }); toast('Не удалось сохранить источник') }
  }

  const season = async () => {
    setSeasonBusy(true)
    try { setData(await admin.loadSeason(pick)); toast('Календарь ' + pick + ' загружен') } catch (e) { toast(message(e, 'Не удалось загрузить календарь')) } finally { setSeasonBusy(false) }
  }

  const years = Array.from({ length: now - FIRST_YEAR + 2 }, (_, i) => now + 1 - i)
  const seasonBar = (
    <div className="tools" style={{ marginTop: 0 }}>
      <label className="t2" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>Сезон
        <select className="fld" value={pick} onChange={(e) => { const y = +e.target.value; setPick(y); if (data?.years.includes(y)) load(y) }} style={{ width: 'auto' }}>
          {years.map((y) => <option key={y} value={y}>{y}{data?.years.includes(y) ? '' : ' · нет в базе'}</option>)}
        </select></label>
      <button className="btn-sm" onClick={season} disabled={seasonBusy}>{seasonBusy && <Spin />}{seasonBusy ? 'Скачиваю календарь…' : 'Загрузить календарь ' + pick}</button>
    </div>
  )

  return (
    <div className="in">
      <Head kicker="FastF1 и OpenF1" title="Данные F1" />
      {data && (
        <section aria-label="Источники данных" className="acard" style={{ marginTop: 24 }}>
          <div className="card-h"><h2>Источник данных</h2><span className="label">действует на следующие загрузки</span></div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 32px', marginTop: 12 }}>
            {SOURCE_ROWS.map(([key, label]) => (
              <div key={key}>
                <div className="label" style={{ marginBottom: 6 }} id={'src-' + key}>{label}</div>
                <div role="group" aria-labelledby={'src-' + key} className="segs">
                  {(['auto', 'fastf1', 'openf1'] as Source[]).map((v) => (
                    <button key={v} onClick={() => setSource(key, v)} aria-pressed={data.sources[key] === v} className={data.sources[key] === v ? 'on' : ''}>{v === 'auto' ? 'Авто' : SRC[v]}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="label" style={{ margin: '12px 0 0', maxWidth: 720 }}>
            «Авто» — OpenF1 для сезонов 2023 и новее (лёгкий HTTP-запрос), FastF1 для 2018–2022. Источники можно смешивать, например результаты из OpenF1, а телеметрию из FastF1. При ошибке данные из другого источника не подставляются — выберите его сами и нажмите «Повторить». OpenF1 очки в результатах не отдаёт.
          </p>
        </section>
      )}
      <div style={{ marginTop: 16 }}>{seasonBar}</div>
      {err && <LoadError retry={() => load()} />}
      {data && !data.events.length && <div className="card" style={{ marginTop: 12, maxWidth: 640 }}>
        <Empty>В базе пока нет календаря. Выберите сезон и нажмите «Загрузить календарь» — это займёт несколько секунд. Потом можно грузить сессии по одной.</Empty></div>}
      {data && data.events.length > 0 && <>
        <label className="al-check" style={{ margin: '4px 0 12px' }}><input type="checkbox" className="cb" checked={telemetry} onChange={() => setTelemetry(!telemetry)} />
          С телеметрией <span className="t3">(дольше и тяжелее; без неё — только результаты и круги)</span></label>
        <div className="tbl-wrap">
          <table className="tbl" style={{ minWidth: 760 }}>
            <thead><tr><th>Этап</th><th>Сессия</th><th>Начало</th><th>Статус</th><th><span className="sr-only">Действие</span></th></tr></thead>
            <tbody>
              {data.events.flatMap((e) => e.sessions.map((s, i) => {
                const [label, color] = STATUS[s.status], wait = pending[s.id] !== undefined && s.status !== 'loading'
                return (
                  <tr key={s.id} className="arow">
                    <td style={{ fontWeight: 500 }}>{i === 0 && e.round + '. ' + e.name}</td>
                    <td>{s.label}</td>
                    <td className="t2">{s.starts_at ? stamp(s.starts_at) : '—'}</td>
                    <td>
                      <span className="sdot"><span style={{ background: wait ? STATUS.loading[1] : color }} />{wait ? 'Запускаю…' : label}</span>
                      {s.status === 'loading' && s.step && <span className="label" style={{ display: 'block' }}>{s.step}</span>}
                      {s.status === 'loaded' && <span className="label" style={{ display: 'block' }}>{origin(s)}</span>}
                      {s.status === 'error' && <span style={{ display: 'block', fontSize: 12, color: '#F2B8BA', maxWidth: 420 }}>{s.error}</span>}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn-sm" disabled={running} onClick={() => start(s)}>{s.status === 'loaded' ? 'Обновить' : s.status === 'error' ? 'Повторить' : 'Загрузить'}</button>
                    </td>
                  </tr>
                )
              }))}
            </tbody>
          </table>
        </div>
        <p className="label" style={{ margin: '12px 0 0', maxWidth: 720 }}>
          Первая загрузка сессии скачивает данные с серверов F1 и может занять несколько минут; повторная идёт из кэша. Данные появляются через 30–120 минут после финиша сессии. Фото пилотов — следующий шаг.
        </p>
      </>}
    </div>
  )
}
