/* Состояние магазина на весь сайт: каталог, корзина (localStorage), валюта, drawer, тост, оформление.
   Корзина живёт в браузере; сервер при заказе сам проверяет цены и остатки — клиенту не верим. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLang } from '../i18n'
import { api, ApiError, type Catalog, type OrderResult, type Product } from '../api'

export interface CartLine { k: string; sku: string; size: string; q: number }
type Status = 'loading' | 'ready' | 'error'
type View = 'cart' | 'done'
export type CheckoutError = 'network' | 'out_of_stock' | 'invalid_items' | 'other'

const KEY = 'slf1.cart.v1'
const MAX_Q = 10

function loadCart(): CartLine[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.filter((l) => l && typeof l.sku === 'string' && l.q > 0) : []
  } catch { return [] }
}

function useShopState() {
  const { lang } = useLang()
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [cart, setCart] = useState<CartLine[]>(loadCart)
  const [currency, setCurrency] = useState<'kzt' | 'usd'>('kzt')
  const [drawer, setDrawer] = useState(false)
  const [view, setView] = useState<View>('cart')
  const [toast, setToast] = useState<string | null>(null)
  const [bump, setBump] = useState(0)
  const [pending, setPending] = useState(false)
  const [order, setOrder] = useState<OrderResult | null>(null)
  const [error, setError] = useState<CheckoutError | null>(null)
  const orderKey = useRef<string | null>(null) // один ключ на одну попытку оформить ЭТУ корзину
  const toastTimer = useRef<number>(0)

  const load = useCallback(() => {
    setStatus('loading')
    api.catalog().then((c) => { setCatalog(c); setStatus('ready') }, () => setStatus('error'))
  }, [])
  useEffect(() => { api.session().catch(() => {}); load() }, [load])
  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const save = (next: CartLine[]) => {
    orderKey.current = null // корзина изменилась — это уже другой заказ
    setError(null)
    setCart(next)
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* ignore */ }
  }

  const bySku = useMemo(() => new Map((catalog?.results ?? []).map((p) => [p.sku, p])), [catalog])
  // строки корзины, для которых нет товара в каталоге, не показываем и не считаем
  const lines = useMemo(() => cart.filter((l) => bySku.has(l.sku)).map((l) => ({ ...l, product: bySku.get(l.sku) as Product })), [cart, bySku])
  const count = lines.reduce((s, l) => s + l.q, 0)
  const totalUsd = lines.reduce((s, l) => s + Number(l.product.price) * l.q, 0)
  const rate = Number(catalog?.rate.kzt_per_usd ?? 0)

  const money = useCallback((usd: number) => currency === 'kzt' && rate
    ? Math.round(usd * rate).toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ₸'
    : '$' + usd.toLocaleString('en-US', { maximumFractionDigits: 2 }), [currency, rate])

  const add = (p: Product, size = '') => {
    const k = p.sku + '|' + size
    const ex = cart.find((l) => l.k === k)
    save(ex ? cart.map((l) => (l.k === k ? { ...l, q: Math.min(MAX_Q, l.q + 1) } : l)) : [...cart, { k, sku: p.sku, size, q: 1 }])
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3200)
    setToast(p.name + (size ? ' · ' + size : ''))
    setBump((b) => b + 1)
    api.track({ path: window.location.pathname, lang, event: 'cart_add' })
  }
  const setQ = (k: string, d: number) => save(cart.map((l) => (l.k === k ? { ...l, q: Math.min(MAX_Q, l.q + d) } : l)).filter((l) => l.q > 0))

  const openCart = () => { setToast(null); if (!pending && view === 'done') setView('cart'); setDrawer(true) }
  const closeCart = () => { setDrawer(false); setView('cart') }

  const checkout = async () => {
    if (pending || !lines.length) return // защита от двойного клика
    orderKey.current ??= crypto.randomUUID()
    setPending(true); setError(null)
    try {
      const res = await api.placeOrder(orderKey.current, lines.map((l) => ({ sku: l.sku, size: l.size, quantity: l.q })))
      save([])
      setOrder(res); setView('done')
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'other'
      setError(code === 'network' || code === 'out_of_stock' || code === 'invalid_items' ? code : 'other')
      if (code !== 'network') orderKey.current = null // сервер ответил отказом — следующая попытка новая
      if (code === 'out_of_stock' || code === 'invalid_items') load() // обновить наличие
    } finally {
      setPending(false)
    }
  }

  return { catalog, status, load, currency, setCurrency, money, rate, lines, count, totalUsd, add, setQ,
    drawer, view, openCart, closeCart, toast, bump, pending, order, error, checkout }
}

type Shop = ReturnType<typeof useShopState>
const ShopCtx = createContext<Shop | null>(null)

export function ShopProvider({ children }: { children: ReactNode }) {
  return <ShopCtx.Provider value={useShopState()}>{children}</ShopCtx.Provider>
}

export function useShop() {
  const v = useContext(ShopCtx)
  if (!v) throw new Error('useShop вне ShopProvider')
  return v
}
