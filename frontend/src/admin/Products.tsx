import { useEffect, useState, type FormEvent } from 'react'
import { admin, api, ApiError, type AdminProduct, type Product } from '../api'
import { TEAMS } from '../data/season2026'
import { ICON } from '../shop/strings'
import { CATS, Drawer, Empty, Head, Ico, LoadError, Portal, Switch, kzt, useLoad, type SectionProps } from './ui'

const SHOP_TEAMS: Product['team'][] = ['MER', 'FER', 'MCL', 'RBR', 'AST', 'WIL', 'VCARB', 'ALP']
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
const MAX_PHOTO = 5 * 1024 * 1024

export default function Products({ toast, refresh }: SectionProps) {
  const { data, setData, err, reload } = useLoad(admin.products)
  const [rate, setRate] = useState(0)
  const [q, setQ] = useState('')
  const [team, setTeam] = useState<'all' | Product['team']>('all')
  const [edit, setEdit] = useState<AdminProduct | 'new' | null>(() => (new URLSearchParams(window.location.search).has('new') ? 'new' : null))
  const [confirm, setConfirm] = useState<AdminProduct | null>(null)
  useEffect(() => { api.catalog().then((c) => setRate(Number(c.rate.kzt_per_usd))).catch(() => {}) }, [])

  const put = (p: AdminProduct) => setData((d) => d && { ...d, results: d.results.some((x) => x.id === p.id) ? d.results.map((x) => (x.id === p.id ? p : x)) : [p, ...d.results] })
  const toggle = async (p: AdminProduct) => {
    try { put(await admin.patchProduct(p.id, { is_active: !p.is_active })); toast(p.is_active ? 'Скрыт из магазина' : 'Снова в магазине') } catch { toast('Не сохранилось — попробуйте ещё раз') }
  }
  const remove = async (p: AdminProduct) => {
    setConfirm(null)
    try {
      await admin.deleteProduct(p.id)
      setData((d) => d && { ...d, total: d.total - 1, results: d.results.filter((x) => x.id !== p.id) })
      refresh()
      toast('Товар удалён', async () => { await admin.restoreProduct(p.id).catch(() => {}); reload(); refresh() })
    } catch { toast('Не удалилось — попробуйте ещё раз') }
  }

  const add = <button className="btn-sm solid" onClick={() => setEdit('new')}><Ico d="M12 5v14M5 12h14" />Добавить товар</button>
  if (err) return <><Head kicker="Магазин" title="Товары" action={add} /><LoadError retry={reload} /></>
  if (!data) return <Head kicker="Магазин" title="Товары" action={add} />
  const ql = q.trim().toLowerCase()
  const list = data.results.filter((p) => (team === 'all' || p.team === team) && (!ql || p.name.toLowerCase().includes(ql)))

  return (
    <div className="in">
      <Head kicker="Магазин" title="Товары" action={add} />
      <div className="tools">
        <label className="search"><span className="sr-only">Поиск товара</span><Ico d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5" />
          <input className="fld" type="search" placeholder="Название" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label className="t2" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>Команда
          <select className="fld" value={team} onChange={(e) => setTeam(e.target.value as typeof team)} style={{ width: 'auto' }}>
            <option value="all">Все</option>{SHOP_TEAMS.map((k) => <option key={k} value={k}>{TEAMS[k].name}</option>)}
          </select></label>
        <span className="t3" style={{ marginLeft: 'auto', fontSize: 13 }}>{list.length === data.total ? data.total + ' товаров' : 'Найдено ' + list.length + ' из ' + data.total}</span>
      </div>
      <div className="tbl-wrap">
        <table className="tbl" style={{ minWidth: 820 }}>
          <thead><tr><th>Товар</th><th>Команда</th><th>Категория</th><th className="num">Цена</th><th className="num">Остаток</th><th style={{ paddingLeft: 24 }}>Витрина</th><th><span className="sr-only">Действия</span></th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} className="arow">
                <td style={{ paddingTop: 8, paddingBottom: 8 }}><span style={{ display: 'flex', alignItems: 'center', gap: 12 }}><Thumb p={p} /><span style={{ maxWidth: 360 }}>{p.name}</span></span></td>
                <td><span className="t2" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span style={{ width: 3, height: 14, background: TEAMS[p.team].color }} />{TEAMS[p.team].name}</span></td>
                <td className="t2">{CATS[p.category]}</td>
                <td className="num" style={{ fontWeight: 500 }}>${Number(p.price).toLocaleString('en-US', { maximumFractionDigits: 2 })}</td>
                <td className="num" style={{ color: p.stock === 0 ? '#E5484D' : p.stock <= 5 ? '#E0A84B' : undefined }}>{p.stock === 0 ? 'нет' : p.stock}</td>
                <td style={{ paddingLeft: 24 }}><Switch on={p.is_active} label={'Показывать в магазине: ' + p.name} onClick={() => toggle(p)} /></td>
                <td style={{ textAlign: 'right', paddingRight: 8, whiteSpace: 'nowrap' }}>
                  <button className="aib" onClick={() => setEdit(p)} aria-label={'Изменить: ' + p.name}><Ico d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z" /></button>
                  <button className="aib" onClick={() => setConfirm(p)} aria-label={'Удалить: ' + p.name}><Ico d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <Empty>{data.total ? 'Ничего не нашлось' : 'Товаров нет. Добавьте первый или запустите seed_shop.'}</Empty>}
      </div>

      {edit && <ProductForm p={edit === 'new' ? null : edit} rate={rate}
        onClose={() => { setEdit(null); window.history.replaceState(null, '', '/admin/products') }}
        onSaved={(p, created) => { put(p); setEdit(null); refresh(); if (created) setData((d) => d && { ...d, total: d.total + 1 }); toast(created ? 'Товар добавлен' : 'Изменения сохранены') }} />}

      {confirm && <Portal>
        <div className="ov center">
          <div role="alertdialog" aria-modal="true" aria-labelledby="cf-t" aria-describedby="cf-d" className="dlg in" onKeyDown={(e) => e.key === 'Escape' && setConfirm(null)}>
            <h2 id="cf-t">Удалить «{confirm.name}»?</h2>
            <p id="cf-d" className="t2">Товар пропадёт из каталога. Уже оформленные заказы сохранятся — в них осталась цена на момент покупки.</p>
            <div className="dw-foot" style={{ padding: 0, border: 0, marginTop: 24 }}>
              <button autoFocus onClick={() => setConfirm(null)} className="al-btn ghost">Оставить товар</button>
              <button onClick={() => remove(confirm)} className="al-btn danger">Удалить товар</button>
            </div>
          </div>
        </div>
      </Portal>}
    </div>
  )
}

function Thumb({ p }: { p: AdminProduct }) {
  return (
    <span className="thumb">
      {p.photo ? <img src={p.photo} alt="" /> : <svg aria-hidden="true" viewBox="0 0 64 64" width="28" height="28"><path d={ICON[p.category]} fill="none" stroke="#8E8E8A" strokeWidth="2" strokeLinejoin="round" /></svg>}
    </span>
  )
}

type Errs = Partial<Record<'name' | 'price' | 'stock' | 'source_url' | 'photo' | 'sizes' | 'other', string>>
const LABEL: Record<keyof Errs, string> = { name: 'название', price: 'цена', stock: 'остаток', source_url: 'источник цены', photo: 'фото', sizes: 'размеры', other: 'сервер' }

function ProductForm({ p, rate, onClose, onSaved }: { p: AdminProduct | null; rate: number; onClose: () => void; onSaved: (p: AdminProduct, created: boolean) => void }) {
  const [f, setF] = useState({
    name: p?.name ?? '', team: p?.team ?? 'MER', category: p?.category ?? 'cap', price: p?.price.replace(/\.00$/, '') ?? '',
    stock: String(p?.stock ?? 0), sizes: p?.sizes ?? [], src: p?.source_url ?? '', active: p?.is_active ?? true,
  })
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState(p?.photo ?? '')
  const [errs, setErrs] = useState<Errs>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (v: unknown) => setF((x) => ({ ...x, [k]: v }))
  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview) }, [preview])

  const pick = (fl: File | undefined) => {
    if (!fl) return
    if (fl.size > MAX_PHOTO) return setErrs((e) => ({ ...e, photo: 'Файл больше 5 МБ' }))
    if (!/^image\/(jpeg|png|webp)$/.test(fl.type)) return setErrs((e) => ({ ...e, photo: 'Нужен JPG, PNG или WebP' }))
    setErrs((e) => ({ ...e, photo: undefined }))
    setFile(fl); setPreview(URL.createObjectURL(fl))
  }

  const check = (): Errs => {
    const e: Errs = {}
    if (!f.name.trim()) e.name = 'Введите название товара'
    if (!(Number(f.price.replace(',', '.')) > 0)) e.price = 'Цена должна быть больше нуля'
    if (!/^\d+$/.test(f.stock.trim())) e.stock = 'Целое число от 0'
    if (!/^https:\/\/\S+\.\S+/.test(f.src.trim())) e.source_url = 'Ссылка должна начинаться с https://'
    return e
  }

  const save = async (ev: FormEvent) => {
    ev.preventDefault()
    if (busy) return
    const e = { ...check(), ...(errs.photo ? { photo: errs.photo } : {}) }
    setErrs(e)
    if (Object.values(e).some(Boolean)) return
    const fd = new FormData()
    fd.append('name', f.name.trim()); fd.append('team', f.team); fd.append('category', f.category)
    fd.append('price', f.price.replace(',', '.')); fd.append('stock', f.stock.trim()); fd.append('sizes', JSON.stringify(f.sizes))
    fd.append('source_url', f.src.trim()); fd.append('is_active', String(f.active))
    if (file) fd.append('photo', file)
    setBusy(true)
    try { onSaved(await admin.saveProduct(p?.id ?? null, fd), !p) } catch (x) {
      const d = x instanceof ApiError && x.status === 400 && x.details && typeof x.details === 'object' ? (x.details as Record<string, string[]>) : null
      setErrs(d ? Object.fromEntries(Object.entries(d).map(([k, v]) => [k in LABEL ? k : 'other', Array.isArray(v) ? v[0] : String(v)])) : { other: 'Не сохранилось — проверьте связь и попробуйте ещё раз' })
    } finally { setBusy(false) }
  }

  const bad = Object.entries(errs).filter(([, v]) => v) as [keyof Errs, string][]
  const usd = Number(f.price.replace(',', '.'))
  const fe = (k: keyof Errs, id: string) => errs[k] && <p id={id} className="al-fe">{errs[k]}</p>

  return (
    <Drawer kicker={p ? 'Товар' : 'Новый товар'} title={p ? 'Изменить товар' : 'Добавить товар'} onClose={onClose}>
      <form onSubmit={save} noValidate style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div className="dw-body form">
          {bad.length > 0 && <div role="alert" className="al-err">Проверьте поля: {bad.map(([k]) => LABEL[k]).join(', ')}{errs.other ? '. ' + errs.other : ''}</div>}
          <div>
            <span className="al-lab">Фото</span>
            <label className="drop">
              <span className="thumb big">{preview ? <img src={preview} alt="Превью фото товара" /> : <Ico size={20} d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />}</span>
              <span><span style={{ display: 'block', fontWeight: 500 }}>{preview ? 'Заменить фото' : 'Загрузить фото'}</span><span className="label">JPG, PNG или WebP · до 5 МБ</span></span>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-describedby="pf-photo-e" onChange={(e) => pick(e.target.files?.[0])} />
            </label>
            {fe('photo', 'pf-photo-e')}
          </div>
          <div><label htmlFor="pf-name" className="al-lab">Название</label>
            <input id="pf-name" className={'fld' + (errs.name ? ' bad' : '')} value={f.name} onChange={(e) => set('name')(e.target.value)} aria-invalid={!!errs.name} aria-describedby="pf-name-e" />{fe('name', 'pf-name-e')}</div>
          <div className="g2">
            <div><label htmlFor="pf-team" className="al-lab">Команда</label>
              <select id="pf-team" className="fld" value={f.team} onChange={(e) => set('team')(e.target.value)}>{SHOP_TEAMS.map((k) => <option key={k} value={k}>{TEAMS[k].name}</option>)}</select></div>
            <div><label htmlFor="pf-cat" className="al-lab">Категория</label>
              <select id="pf-cat" className="fld" value={f.category} onChange={(e) => set('category')(e.target.value)}>{Object.entries(CATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          </div>
          <div className="g2">
            <div><label htmlFor="pf-price" className="al-lab">Цена, US$</label>
              <input id="pf-price" className={'fld' + (errs.price ? ' bad' : '')} inputMode="decimal" value={f.price} onChange={(e) => set('price')(e.target.value)} aria-invalid={!!errs.price} aria-describedby="pf-price-h" />
              <p id="pf-price-h" className={errs.price ? 'al-fe' : 'al-hint'}>{errs.price || (usd > 0 && rate ? '≈ ' + kzt(Math.round(usd * rate)) + ' по курсу НБ РК' : 'Цена с официального магазина')}</p></div>
            <div><label htmlFor="pf-stock" className="al-lab">Остаток, шт</label>
              <input id="pf-stock" className={'fld' + (errs.stock ? ' bad' : '')} inputMode="numeric" value={f.stock} onChange={(e) => set('stock')(e.target.value)} aria-invalid={!!errs.stock} aria-describedby="pf-stock-e" />{fe('stock', 'pf-stock-e')}</div>
          </div>
          <fieldset style={{ margin: 0, padding: 0, border: 0 }}><legend className="al-lab">Размеры</legend>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {SIZES.map((z) => {
                const on = f.sizes.includes(z)
                return <button key={z} type="button" aria-pressed={on} className={'pill sq' + (on ? ' on' : '')} onClick={() => set('sizes')(on ? f.sizes.filter((x) => x !== z) : [...f.sizes, z])}>{z}</button>
              })}
              <button type="button" aria-pressed={!f.sizes.length} className={'pill sq' + (!f.sizes.length ? ' on' : '')} onClick={() => set('sizes')([])}>Один размер</button>
            </div>
            <p className="al-hint">Для кепок и аксессуаров — «Один размер»</p>{fe('sizes', 'pf-sizes-e')}</fieldset>
          <div><label htmlFor="pf-src" className="al-lab">Источник цены</label>
            <input id="pf-src" className={'fld' + (errs.source_url ? ' bad' : '')} type="url" placeholder="https://f1store.formula1.com/…" value={f.src} onChange={(e) => set('src')(e.target.value)} aria-invalid={!!errs.source_url} aria-describedby="pf-src-e" />
            <p id="pf-src-e" className={errs.source_url ? 'al-fe' : 'al-hint'}>{errs.source_url || 'Страница товара, откуда взята цена'}</p></div>
          <div className="toggle-row"><span><span style={{ display: 'block', fontWeight: 500 }}>Показывать в магазине</span><span className="label">Скрытый товар остаётся в старых заказах</span></span>
            <Switch on={f.active} label="Показывать в магазине" onClick={() => set('active')(!f.active)} /></div>
        </div>
        <div className="dw-foot">
          <button type="button" onClick={onClose} className="al-btn ghost">Отмена</button>
          <button type="submit" disabled={busy} className="al-btn" style={{ flex: 1.4 }}>{p ? 'Сохранить' : 'Добавить товар'}</button>
        </div>
      </form>
    </Drawer>
  )
}
