import { useEffect, useState } from 'react'
import { admin, type OrderDetail, type OrderStatus } from '../api'
import { Drawer, Empty, Head, Ico, kzt, LoadError, STATUS, StatusDot, stamp, useLoad, type SectionProps } from './ui'

const KEYS = Object.keys(STATUS) as OrderStatus[]

export default function Orders({ toast, refresh }: SectionProps) {
  const { data, err, reload } = useLoad(admin.orders)
  const [q, setQ] = useState('')
  const [f, setF] = useState<'all' | OrderStatus>('all')
  const [open, setOpen] = useState<string | null>(() => new URLSearchParams(window.location.search).get('open'))

  if (err) return <><Head kicker="Магазин" title="Заказы" /><LoadError retry={reload} /></>
  if (!data) return <Head kicker="Магазин" title="Заказы" />
  const total = data.results.length
  const ql = q.trim().toLowerCase()
  // shortcut: фильтр на клиенте по последним 200 заказам; станет больше — передавать q/status в API (он их уже понимает)
  const list = data.results.filter((o) => (f === 'all' || o.status === f) && (!ql || o.number.toLowerCase().includes(ql) || o.customer.toLowerCase().includes(ql) || o.email.toLowerCase().includes(ql)))

  return (
    <div className="in">
      <Head kicker="Магазин" title="Заказы" />
      <div className="tools">
        <label className="search"><span className="sr-only">Поиск заказа</span><Ico d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5" />
          <input className="fld" type="search" placeholder="Номер или покупатель" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div role="group" aria-label="Статус" className="pills">
          {(['all', ...KEYS] as const).map((k) => (
            <button key={k} onClick={() => setF(k)} aria-pressed={f === k} className={'pill' + (f === k ? ' on' : '')}>
              {k === 'all' ? 'Все' : STATUS[k][0]} <span>{k === 'all' ? total : data.counts[k] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="tbl-wrap">
        <table className="tbl" style={{ minWidth: 720 }}>
          <thead><tr><th>Номер</th><th>Покупатель</th><th>Дата</th><th>Товаров</th><th>Статус</th><th className="num">Сумма</th></tr></thead>
          <tbody>
            {list.map((o) => (
              <tr key={o.number} className="arow" onClick={() => setOpen(o.number)} style={{ cursor: 'pointer' }}>
                <td><button className="linkbtn" onClick={(e) => { e.stopPropagation(); setOpen(o.number) }}>{o.number}</button></td>
                <td>{o.customer}</td><td className="t2">{stamp(o.created_at)}</td><td className="t2">{o.items_count}</td>
                <td><StatusDot s={o.status} /></td><td className="num" style={{ fontWeight: 500 }}>{kzt(o.total_kzt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <Empty>{total ? 'Нет заказов по этому фильтру' : 'Заказов пока нет. Оформите тестовый в магазине — он появится здесь.'}</Empty>}
      </div>
      {open && <OrderDrawer number={open} onClose={() => { setOpen(null); window.history.replaceState(null, '', '/admin/orders') }}
        onSaved={(o) => { reload(); refresh(); toast('Заказ ' + o.number + ': ' + STATUS[o.status][0].toLowerCase()) }} />}
    </div>
  )
}

function OrderDrawer({ number, onClose, onSaved }: { number: string; onClose: () => void; onSaved: (o: OrderDetail) => void }) {
  const [o, setO] = useState<OrderDetail | null>(null)
  const [err, setErr] = useState('')
  const [status, setStatus] = useState<OrderStatus>('created')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    admin.order(number).then((d) => { setO(d); setStatus(d.status) }).catch(() => setErr('Заказ не найден'))
  }, [number])

  const save = async () => {
    if (!o || busy) return
    setBusy(true); setErr('')
    try { const d = await admin.setStatus(o.number, status); setO(d); onSaved(d) } catch { setErr('Не сохранилось — попробуйте ещё раз') } finally { setBusy(false) }
  }
  const same = !o || status === o.status

  return (
    <Drawer kicker="Заказ" title={number} onClose={onClose}>
      <div className="dw-body">
        {err && <div role="alert" className="al-err">{err}</div>}
        {o && <>
          <dl className="dl">
            <div><dt>Покупатель</dt><dd>{o.customer}</dd></div>
            <div><dt>Email</dt><dd className="t2">{o.email || '—'}</dd></div>
            <div><dt>Создан</dt><dd>{stamp(o.created_at)}</dd></div>
            <div><dt>Оплата</dt><dd className="t2">Нет — демо-заказ</dd></div>
          </dl>
          <h3 className="dw-h3">Состав</h3>
          {o.items.map((i, k) => (
            <div key={k} className="lrow"><span><span style={{ display: 'block' }}>{i.name}</span>
              <span className="label">{[i.size, i.quantity + ' шт', '$' + i.unit_price + ' за шт'].filter(Boolean).join(' · ')}</span></span>
              <span style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>{kzt(i.sum_kzt)}</span></div>
          ))}
          <div className="lrow" style={{ borderTopColor: 'var(--text)', fontWeight: 500 }}><span>Итого</span><span>{kzt(o.total_kzt)}</span></div>
          <p className="label" style={{ margin: '4px 0 0' }}>Цены зафиксированы на момент заказа · курс {o.kzt_rate} ₸ за $</p>
          <label htmlFor="od-status" className="al-lab" style={{ marginTop: 28 }}>Статус</label>
          <select id="od-status" className="fld" value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)}>
            {(Object.keys(STATUS) as OrderStatus[]).map((k) => <option key={k} value={k}>{STATUS[k][0]}</option>)}
          </select>
          <h3 className="dw-h3">История</h3>
          {o.history.map((h, k) => (
            <div key={k} className="hist"><span style={{ background: STATUS[h.status][1] }} /><span style={{ flex: 1 }}>{k ? STATUS[h.status][0] : 'Заказ создан'}</span><span className="t3">{stamp(h.at)}</span></div>
          ))}
        </>}
      </div>
      <div className="dw-foot">
        <button type="button" onClick={onClose} className="al-btn ghost">Закрыть</button>
        <button type="button" onClick={save} disabled={same || busy} className="al-btn" style={{ flex: 1.4 }}>Сохранить статус</button>
      </div>
    </Drawer>
  )
}
