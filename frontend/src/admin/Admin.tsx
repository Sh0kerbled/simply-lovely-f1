/* Админка по макету AdminU. Раздел берётся из адреса: /admin, /admin/orders, … — работает «Назад» и ссылки. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { admin, ApiError, type AdminUser, type Me, type Overview as OverviewData } from '../api'
import { Logo } from '../components/Layout'
import { TEAMS } from '../data/season2026'
import { Link, navigate } from '../router'
import Analytics from './Analytics'
import DataF1 from './DataF1'
import Orders from './Orders'
import Products from './Products'
import { Empty, Head, Ico, kzt, LoadError, StatusDot, Switch, dayLabel, stamp, useLoad, type SectionProps, type Toast } from './ui'


const NAV = [
  ['', 'Обзор', 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
  ['analytics', 'Аналитика', 'M3 3v18h18M7 15l4-4 3 3 6-6'],
  ['orders', 'Заказы', 'M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4'],
  ['products', 'Товары', 'M3 12V3h9l9 9-9 9zM7.5 7.5h.01'],
  ['data', 'Данные F1', 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3'],
  ['users', 'Пользователи', 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8'],
] as const
type Sec = (typeof NAV)[number][0]

export default function Admin({ path }: { path: string }) {
  const sec = path.replace(/^\/admin\/?/, '').split('/')[0] as Sec
  const [me, setMe] = useState<Me | null>(null)
  const [counts, setCounts] = useState<Partial<Record<Sec, number>>>({})
  const [toast, setToast] = useState<{ t: string; undo?: () => void } | null>(null)
  const timer = useRef(0)

  useEffect(() => { document.title = 'Админка · Simply Lovely F1' }, [])
  useEffect(() => {
    admin.me().then((m) => (m.staff ? setMe(m) : navigate('/admin/login'))).catch(() => navigate('/admin/login'))
  }, [])

  const refresh = useCallback(() => {
    Promise.all([admin.overview(), admin.products(), admin.users()])
      .then(([o, p, u]) => setCounts({ orders: o.new_orders, products: p.total, users: u.results.length }))
      .catch(() => {})
  }, [])
  useEffect(() => { if (me) refresh() }, [me, refresh])

  const show: Toast = useCallback((t, undo) => {
    clearTimeout(timer.current)
    setToast({ t, undo })
    timer.current = window.setTimeout(() => setToast(null), undo ? 6000 : 3200)
  }, [])

  const logout = async () => { await admin.logout().catch(() => {}); navigate('/admin/login') }

  if (!me) return <div className="adm" aria-busy="true" />
  const props = { toast: show, refresh }
  return (
    <div className="adm">
      <aside className="aside">
        <Logo />
        <nav aria-label="Разделы админки" className="sidenav">
          <div className="hs label" style={{ padding: '0 8px 8px' }}>Управление</div>
          {NAV.map(([k, label, icon]) => (
            <Link key={k} href={'/admin' + (k ? '/' + k : '')} className={'nv' + (sec === k ? ' cur' : '')} aria-current={sec === k ? 'page' : undefined}>
              <Ico d={icon} /><span style={{ flex: 1 }}>{label}</span><span className="label">{counts[k] || ''}</span>
            </Link>
          ))}
        </nav>
        <div className="sidefoot">
          <Link href="/" className="lk" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}><Ico d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />Открыть сайт</Link>
          <div className="acct">
            <span className="ava">{(me.name || '?')[0].toUpperCase()}</span>
            <span style={{ minWidth: 0 }}><span style={{ display: 'block', fontWeight: 500 }}>{me.name}</span><span className="label" style={{ display: 'block' }}>{me.superuser ? 'Администратор' : 'Сотрудник'}</span></span>
            <button onClick={logout} aria-label="Выйти" title="Выйти" className="aib" style={{ marginLeft: 'auto' }}><Ico d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></button>
          </div>
        </div>
      </aside>

      <main className="adm-main">
        {sec === '' && <Overview />}
        {sec === 'analytics' && <Analytics />}
        {sec === 'orders' && <Orders {...props} />}
        {sec === 'products' && <Products {...props} />}
        {sec === 'data' && <DataF1 toast={show} />}
        {sec === 'users' && <Users {...props} />}
        {!NAV.some(([k]) => k === sec) && <Head kicker="Админка" title="Нет такого раздела" />}
      </main>

      {toast && (
        <div role="status" className="toast in">
          <Ico d="M5 12.5l4.5 4.5L19 7.5" sw={2} />{toast.t}
          {toast.undo && <button onClick={() => { toast.undo!(); setToast(null) }}>Вернуть</button>}
        </div>
      )}
    </div>
  )
}

/* ---------- Обзор ---------- */
function Overview() {
  const { data: d, err, reload } = useLoad(admin.overview)
  const today = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(' г.', '')
  const add = <button className="btn-sm solid" onClick={() => navigate('/admin/products?new=1')}><Ico d="M12 5v14M5 12h14" />Добавить товар</button>
  if (err) return <><Head kicker={today} title="Обзор" action={add} /><LoadError retry={reload} /></>
  if (!d) return <Head kicker={today} title="Обзор" action={add} />
  return (
    <div className="in">
      <Head kicker={today} title="Обзор" action={add} />
      <div className="kpis">
        <Stat l="Новые заказы" v={d.new_orders} s="ждут обработки" />
        <Stat l="Выручка за 7 дней" v={kzt(d.revenue_7d_kzt)} s="без отменённых · демо, без оплаты" />
        <Stat l="Заканчиваются" v={d.low_stock_count} s="товаров с остатком 5 шт и меньше" warn={d.low_stock_count > 0} />
        <Stat l="Последняя загрузка" v={d.last_ingest ? stamp(d.last_ingest.at) : '—'} s={d.last_ingest ? d.last_ingest.name : 'сессии F1 ещё не загружались'} />
      </div>
      <div className="flexrow">
        <section aria-label="Заказы по дням" className="acard" style={{ flex: '2 1 520px', minWidth: 0 }}>
          <div className="card-h"><h2>Заказы по дням</h2><span className="label">последние 14 дней</span></div>
          <DayBars days={d.orders_by_day} />
        </section>
        <section aria-label="Заканчиваются" className="acard" style={{ flex: '1 1 280px' }}>
          <div className="card-h"><h2>Заканчиваются</h2><Link href="/admin/products" className="lk" style={{ fontSize: 13 }}>Все товары →</Link></div>
          {d.low_stock.length ? d.low_stock.map((p) => (
            <div key={p.id} className="lowrow">
              <span style={{ width: 3, height: 24, background: TEAMS[p.team]?.color ?? 'var(--line3)' }} />
              <span className="ell" style={{ flex: 1 }}>{p.name}</span>
              <span style={{ color: p.stock === 0 ? '#E5484D' : '#E0A84B', fontWeight: 500 }}>{p.stock} шт</span>
            </div>
          )) : <Empty>Всего хватает</Empty>}
        </section>
      </div>
      <section aria-label="Последние заказы" className="acard" style={{ marginTop: 12 }}>
        <div className="card-h"><h2>Последние заказы</h2><Link href="/admin/orders" className="lk" style={{ fontSize: 13 }}>Все заказы →</Link></div>
        {d.recent.length ? (
          <table className="tbl tight"><tbody>
            {d.recent.map((o) => (
              <tr key={o.number} className="arow" onClick={() => navigate('/admin/orders?open=' + o.number)} style={{ cursor: 'pointer' }}>
                <td style={{ fontWeight: 500 }}><Link href={'/admin/orders?open=' + o.number}>{o.number}</Link></td>
                <td className="t2">{o.customer}</td><td className="t3 hs">{stamp(o.created_at)}</td>
                <td><StatusDot s={o.status} /></td><td className="num" style={{ fontWeight: 500 }}>{kzt(o.total_kzt)}</td>
              </tr>
            ))}
          </tbody></table>
        ) : <Empty>Заказов пока нет. Оформите тестовый в магазине — он появится здесь.</Empty>}
      </section>
    </div>
  )
}

const Stat = ({ l, v, s, warn }: { l: string; v: ReactNode; s: string; warn?: boolean }) => (
  <div className="acard"><div className="t2" style={{ fontSize: 13 }}>{l}</div><div className="w kpi" style={{ color: warn ? '#E0A84B' : undefined }}>{v}</div><div className="label" style={{ marginTop: 8 }}>{s}</div></div>
)

function DayBars({ days }: { days: OverviewData['orders_by_day'] }) {
  const mx = Math.max(1, ...days.map((d) => d.orders))
  return <>
    <div className="bars" role="img" aria-label={'Заказы по дням: ' + days.map((d) => dayLabel(d.date) + ' — ' + d.orders).join(', ')}>
      {days.map((d, i) => {
        const last = i === days.length - 1
        return (
          <div key={d.date} title={dayLabel(d.date) + ': ' + d.orders}>
            <span style={{ color: last ? 'var(--text)' : 'var(--text3)' }}>{d.orders}</span>
            <span className="br" style={{ height: (d.orders / mx) * 100 + '%', minHeight: 2, background: last ? 'var(--text)' : 'var(--line3)', animationDelay: i * 0.03 + 's' }} />
          </div>
        )
      })}
    </div>
    <div className="bars-x" aria-hidden="true">{days.map((d) => <span key={d.date}>{Number(d.date.slice(8))}</span>)}</div>
  </>
}

/* ---------- Пользователи ---------- */
function Users({ toast, refresh }: SectionProps) {
  const { data, setData, err, reload } = useLoad(admin.users)
  const toggle = async (u: AdminUser) => {
    try {
      const nu = await admin.setStaff(u.id, !u.is_staff)
      setData((d) => d && { ...d, results: d.results.map((x) => (x.id === u.id ? nu : x)) })
      toast(nu.is_staff ? u.name + ' получил доступ к админке' : u.name + ' больше не может войти в админку')
      refresh()
    } catch (e) {
      toast(e instanceof ApiError && e.code === 'superuser_only' ? 'Доступ выдаёт только главный администратор' : 'Не сохранилось — попробуйте ещё раз')
    }
  }
  return (
    <div className="in">
      <Head kicker="Аккаунты" title="Пользователи" />
      {err && <LoadError retry={reload} />}
      {data && (
        <div className="tbl-wrap" style={{ marginTop: 24 }}>
          <table className="tbl" style={{ minWidth: 640 }}>
            <thead><tr><th>Имя</th><th>Email</th><th>С нами с</th><th className="num">Заказов</th><th style={{ paddingLeft: 24 }}>Доступ к админке</th></tr></thead>
            <tbody>
              {data.results.map((u) => {
                const self = u.id === data.me
                return (
                  <tr key={u.id} className="arow">
                    <td style={{ fontWeight: 500 }}>{u.name}{self && <span className="label"> · это вы</span>}</td>
                    <td className="t2">{u.email || '—'}</td>
                    <td className="t2">{new Date(u.date_joined).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="num">{u.orders}</td>
                    <td style={{ paddingLeft: 24 }}>
                      <Switch on={u.is_staff} label={'Доступ к админке: ' + u.name} onClick={() => toggle(u)} disabled={self || !data.can_edit} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {data && !data.can_edit && <p className="label" style={{ marginTop: 12 }}>Менять доступ может только главный администратор (superuser).</p>}
    </div>
  )
}
