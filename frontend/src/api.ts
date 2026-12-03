/* Клиент к Django API. Сессия + CSRF: cookie csrftoken ставит GET /api/auth/session/. */

export interface Product {
  sku: string
  name: string
  team: 'MER' | 'FER' | 'MCL' | 'RBR' | 'AST' | 'WIL' | 'VCARB' | 'ALP'
  category: 'cap' | 'tee' | 'polo' | 'hoodie' | 'jacket' | 'acc'
  price: string // Decimal строкой: "57.00"
  currency: string
  sizes: string[]
  in_stock: boolean
  photo: string | null
}
export interface Catalog { rate: { kzt_per_usd: string; date: string }; results: Product[] }
export interface OrderResult { number: string; status: string; total: string; currency: string; kzt_rate: string; items_count: number }
export interface OrderLine { sku: string; size: string; quantity: number }

export class ApiError extends Error {
  constructor(public status: number, public code: string, public details: unknown = null) { super(code) }
}

function csrf() {
  return document.cookie.split('; ').find((c) => c.startsWith('csrftoken='))?.split('=')[1] ?? ''
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  // FormData (фото товара): Content-Type с boundary ставит сам браузер
  const type: Record<string, string> = init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }
  try {
    res = await fetch(url, { credentials: 'same-origin', ...init, headers: { ...type, 'X-CSRFToken': csrf(), ...init.headers } })
  } catch {
    throw new ApiError(0, 'network')
  }
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, body?.error ?? 'http_' + res.status, body?.details ?? body)
  return body as T
}

const send = <T,>(url: string, method: string, data?: unknown) =>
  request<T>(url, { method, body: data instanceof FormData ? data : data === undefined ? undefined : JSON.stringify(data) })

export const api = {
  session: () => request<{ authenticated: boolean; username: string | null }>('/api/auth/session/'),
  catalog: () => request<Catalog>('/api/shop/products/'),
  placeOrder: (idempotency_key: string, items: OrderLine[]) =>
    request<OrderResult>('/api/shop/orders/', { method: 'POST', body: JSON.stringify({ idempotency_key, items }) }),
  track: (data: { path: string; lang: string; event?: 'view' | 'cart_add'; ref?: string }) =>
    send<null>('/api/track/', 'POST', data).catch(() => null), // аналитика не должна ломать сайт
}

/* ---------- данные F1 (публичные, только чтение) ---------- */
export interface F1Driver { abbr: string; number: number | null; name: string; team: string; color: string }
export interface F1CalSession { id: number; kind: string; label: string; starts_at: string | null; telemetry: boolean; loaded: boolean }
export interface F1Event { round: number; name: string; country: string; location: string; format: string; date: string; sessions: F1CalSession[]; winner: F1Driver | null }
export interface F1Result extends F1Driver { position: number | null; grid: number | null; status: string; points: number; laps: number | null; time_ms: number | null; q: (number | null)[] }
export interface F1SessionData extends Omit<F1CalSession, 'loaded'> {
  event: { year: number; round: number; name: string; country: string; location: string; date: string }
  results: F1Result[]
}
export interface F1Lap { n: number; t: number | null; s: (number | null)[]; compound: string; stint: number | null; tyre_life: number | null; pit_in: boolean; pit_out: boolean; best: boolean; ok: boolean; telemetry: boolean }
/** Телеметрия круга: массивы одинаковой длины (d — метры, t — мс от начала круга, x/y — 1/10 м). */
export interface F1Block { d: number[]; t: number[]; v: number[]; th: number[]; br: number[]; g: number[]; rpm: number[]; drs: number[]; x?: number[]; y?: number[] }
export interface F1LapTelemetry { lap: { n: number; t: number | null; s: (number | null)[] }; data: F1Block }

export interface F1ReplayCar extends F1Driver {
  position: number | null; status: string; out: boolean; b: number[]; pits: number[]; tyres: string
  xy: { s: number; x: number[]; y: number[] } | null // траектория: s — секунда гонки первой точки, дальше по точке в секунду
}
export interface F1Replay extends Omit<F1CalSession, 'loaded'> {
  event: F1SessionData['event']; laps: number; cars: F1ReplayCar[]; outline: { x: number[]; y: number[]; t: number[] } | null
}

export const f1 = {
  years: () => request<{ years: number[]; loaded: number[]; telemetry: number[] }>('/api/f1/years/'),
  calendar: (year?: number) => request<{ year: number | null; events: F1Event[] }>('/api/f1/calendar/' + (year ? '?year=' + year : '')),
  session: (id: number) => request<F1SessionData>(`/api/f1/sessions/${id}/`),
  laps: (id: number, driver: string) => request<{ laps: F1Lap[] }>(`/api/f1/sessions/${id}/laps/?driver=${encodeURIComponent(driver)}`),
  replay: (id: number) => request<F1Replay>(`/api/f1/sessions/${id}/replay/`),
  telemetry: (id: number, driver: string, lap?: number) =>
    request<F1LapTelemetry>(`/api/f1/sessions/${id}/telemetry/?driver=${encodeURIComponent(driver)}${lap ? '&lap=' + lap : ''}`),
}

/* ---------- админка ---------- */
export type OrderStatus = 'created' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
export interface Me { staff: boolean; name?: string; email?: string; superuser?: boolean }
export interface OrderRow { number: string; customer: string; email: string; created_at: string; status: OrderStatus; items_count: number; total: string; total_kzt: number }
export interface OrderDetail extends OrderRow {
  kzt_rate: string
  items: { name: string; size: string; quantity: number; unit_price: string; sum_kzt: number }[]
  history: { status: OrderStatus; at: string }[]
}
export interface AdminProduct {
  id: number; sku: string; name: string; team: Product['team']; category: Product['category']; price: string; currency: string
  sizes: string[]; stock: number; is_active: boolean; source_url: string; photo: string | null
}
export interface AdminUser { id: number; name: string; email: string; date_joined: string; orders: number; is_staff: boolean }
export interface Overview {
  new_orders: number; revenue_7d_kzt: number; low_stock_count: number; last_ingest: { name: string; at: string } | null
  low_stock: { id: number; name: string; team: Product['team']; stock: number }[]
  orders_by_day: { date: string; orders: number }[]
  recent: OrderRow[]
}
export interface Report {
  days: number; start: string; end: string; visitors: number; pageviews: number; prev_visitors: number; prev_pageviews: number; live: number
  series: { date: string; visitors: number; pageviews: number }[]
  pages: { path: string; pageviews: number; visitors: number }[]
  sources: { label: string; visitors: number }[]
  devices: Record<string, number>; langs: Record<string, number>; hours: number[]
  funnel: { shop: number; cart: number; orders: number }
}
export interface F1Session {
  id: number; kind: string; label: string; starts_at: string | null; status: 'new' | 'loading' | 'loaded' | 'error'
  step: string; error: string; has_telemetry: boolean; loaded_at: string | null; results_source: string; telemetry_source: string
}
export type Source = 'auto' | 'fastf1' | 'openf1'
export type Sources = Record<'calendar' | 'results' | 'telemetry', Source>
export interface F1Data { sources: Sources; years: number[]; year: number | null; events: { round: number; name: string; date: string; sessions: F1Session[] }[] }
export type LoginStep = { step: 'otp'; email: string } | ({ step: 'done' } & Me)

export const admin = {
  me: () => request<Me>('/api/auth/admin/me/'),
  login: (email: string, password: string, remember: boolean) => send<LoginStep>('/api/auth/admin/login/', 'POST', { email, password, remember }),
  otp: (code: string, backup: boolean, trust: boolean) => send<LoginStep>('/api/auth/admin/otp/', 'POST', { code, backup, trust }),
  logout: () => send<null>('/api/auth/admin/logout/', 'POST'),
  resetPassword: (email: string) => send<{ ok: true }>('/api/auth/password-reset/', 'POST', { email }),
  overview: () => request<Overview>('/api/admin/overview/'),
  analytics: (days: number) => request<Report>('/api/admin/analytics/?days=' + days),
  orders: () => request<{ counts: Partial<Record<OrderStatus, number>>; results: OrderRow[] }>('/api/admin/orders/'),
  order: (n: string) => request<OrderDetail>('/api/admin/orders/' + encodeURIComponent(n) + '/'),
  setStatus: (n: string, status: OrderStatus) => send<OrderDetail>('/api/admin/orders/' + encodeURIComponent(n) + '/', 'PATCH', { status }),
  products: () => request<{ total: number; results: AdminProduct[] }>('/api/admin/products/'),
  saveProduct: (id: number | null, data: FormData) => send<AdminProduct>(id ? `/api/admin/products/${id}/` : '/api/admin/products/', id ? 'PATCH' : 'POST', data),
  patchProduct: (id: number, data: Partial<AdminProduct>) => send<AdminProduct>(`/api/admin/products/${id}/`, 'PATCH', data),
  deleteProduct: (id: number) => send<null>(`/api/admin/products/${id}/`, 'DELETE'),
  restoreProduct: (id: number) => send<AdminProduct>(`/api/admin/products/${id}/restore/`, 'POST'),
  data: (year?: number) => request<F1Data>('/api/admin/data/' + (year ? '?year=' + year : '')),
  setSources: (s: Partial<Sources>) => send<Sources>('/api/admin/data/sources/', 'PUT', s),
  loadSeason: (year: number) => send<F1Data>('/api/admin/data/season/', 'POST', { year }),
  loadSession: (id: number, telemetry: boolean) => send<null>(`/api/admin/data/sessions/${id}/load/`, 'POST', { telemetry }),
  users: () => request<{ me: number; can_edit: boolean; results: AdminUser[] }>('/api/admin/users/'),
  setStaff: (id: number, is_staff: boolean) => send<AdminUser>(`/api/admin/users/${id}/`, 'PATCH', { is_staff }),
}
