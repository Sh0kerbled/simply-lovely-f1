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
  try {
    res = await fetch(url, { credentials: 'same-origin', ...init, headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf(), ...init.headers } })
  } catch {
    throw new ApiError(0, 'network')
  }
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, body?.error ?? 'http_' + res.status, body?.details ?? body)
  return body as T
}

export const api = {
  session: () => request<{ authenticated: boolean; username: string | null }>('/api/auth/session/'),
  catalog: () => request<Catalog>('/api/shop/products/'),
  placeOrder: (idempotency_key: string, items: OrderLine[]) =>
    request<OrderResult>('/api/shop/orders/', { method: 'POST', body: JSON.stringify({ idempotency_key, items }) }),
}
