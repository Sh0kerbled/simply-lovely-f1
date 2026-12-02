import type { Dict } from '../i18n'

type ShopStrings = {
  filters: string; showN: string; kicker: string; title: string; lead: string; curA: string; rate: (r: string, d: string) => string
  teamsA: string; all: string; cat: string; cats: Record<'all' | 'cap' | 'tee' | 'polo' | 'hoodie' | 'jacket' | 'acc', string>
  price: string; prices: Record<'all' | 'lo' | 'mid' | 'hi', string>; clear: string; source: string; catalog: string; found: (n: number) => string
  sort: string; sorts: Record<'pop' | 'asc' | 'desc', string>; size: string; toCart: string; inCart: string; none: string
  added: string; openCart: string; close: string; remove: string; emptyCart: string; items: string; total: string; noPay: string
  buy: string; buying: string; doneT: string; doneS: string; orderNo: string; status: string; created: string; myOrders: string; continue: string
  oneSize: string; sizeL: string; dec: string; inc: string; loading: string; loadErr: string; retry: string; soldOut: string
  errors: Record<'network' | 'out_of_stock' | 'invalid_items' | 'other', string>
}

const ruPlural = (n: number) => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'товар' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'товара' : 'товаров')
const fmtDate = (d: string) => d.split('-').reverse().join('.')

export const shopT: Dict<ShopStrings> = {
  ru: { filters: 'Фильтры', showN: 'Показать', kicker: 'Паддок-шоп', title: 'Магазин', lead: 'Официальная экипировка команд по реальным ценам F1 Store. Оплаты нет: «Оформить заказ» сразу создаёт заказ в личном кабинете.',
    curA: 'Валюта', rate: (r, d) => `Курс НБ РК на ${fmtDate(d)}: 1 $ = ${r.replace('.', ',')} ₸`, teamsA: 'Команды', all: 'Все команды',
    cat: 'Категория', cats: { all: 'Всё', cap: 'Кепки', tee: 'Футболки', polo: 'Поло', hoodie: 'Худи', jacket: 'Куртки', acc: 'Аксессуары' },
    price: 'Цена', prices: { all: 'Любая', lo: 'до $60', mid: '$60–120', hi: 'от $120' }, clear: 'Сбросить фильтры',
    source: 'Цены — полная стоимость в официальном F1 Store (US$), без скидок по промокодам. Обновлено 30.11.2026.',
    catalog: 'Каталог', found: ruPlural, sort: 'Сортировка', sorts: { pop: 'Популярные', asc: 'Сначала дешевле', desc: 'Сначала дороже' }, size: 'Размер',
    toCart: 'В корзину', inCart: 'В корзине', none: 'По этим фильтрам ничего нет.', added: 'Добавлено:', openCart: 'Открыть корзину',
    close: 'Закрыть', remove: 'Удалить', emptyCart: 'Корзина пуста.', items: 'Товаров', total: 'Итого', noPay: 'Оплата не принимается — это демо. Заказ сохранится в личном кабинете.',
    buy: 'Оформить заказ', buying: 'Оформляем…', doneT: 'Заказ создан', doneS: 'Мы сохранили заказ в личном кабинете. Статус будет меняться в админке.', orderNo: 'Номер', status: 'Статус', created: 'Создан',
    myOrders: 'Мои заказы', continue: 'Продолжить покупки', oneSize: 'один размер', sizeL: 'размер', dec: 'Уменьшить количество', inc: 'Увеличить количество',
    loading: 'Загружаем каталог…', loadErr: 'Не удалось загрузить каталог. Сервер запущен?', retry: 'Повторить', soldOut: 'Нет в наличии',
    errors: { network: 'Нет связи с сервером. Нажмите ещё раз — дубль не создастся.', out_of_stock: 'Часть товаров закончилась. Уменьшите количество.', invalid_items: 'В корзине есть недоступные товары. Удалите их.', other: 'Не получилось оформить заказ. Попробуйте ещё раз.' } },
  kz: { filters: 'Сүзгілер', showN: 'Көрсету', kicker: 'Паддок-шоп', title: 'Дүкен', lead: 'Командалардың ресми киімі F1 Store нақты бағасымен. Төлем жоқ: «Тапсырыс беру» жеке кабинетте бірден тапсырыс жасайды.',
    curA: 'Валюта', rate: (r, d) => `ҚР ҰБ бағамы ${fmtDate(d)}: 1 $ = ${r.replace('.', ',')} ₸`, teamsA: 'Командалар', all: 'Барлық командалар',
    cat: 'Санат', cats: { all: 'Барлығы', cap: 'Кепкалар', tee: 'Футболкалар', polo: 'Поло', hoodie: 'Худи', jacket: 'Күртелер', acc: 'Аксессуарлар' },
    price: 'Баға', prices: { all: 'Кез келген', lo: '$60 дейін', mid: '$60–120', hi: '$120 бастап' }, clear: 'Сүзгілерді тазалау',
    source: 'Бағалар — ресми F1 Store толық құны (US$), промокод жеңілдіксіз. 30.11.2026 жаңартылды.',
    catalog: 'Каталог', found: (n) => n + ' тауар', sort: 'Сұрыптау', sorts: { pop: 'Танымал', asc: 'Арзанынан', desc: 'Қымбатынан' }, size: 'Өлшем',
    toCart: 'Себетке', inCart: 'Себетте', none: 'Бұл сүзгілер бойынша ештеңе жоқ.', added: 'Қосылды:', openCart: 'Себетті ашу',
    close: 'Жабу', remove: 'Жою', emptyCart: 'Себет бос.', items: 'Тауарлар', total: 'Барлығы', noPay: 'Төлем қабылданбайды — бұл демо. Тапсырыс жеке кабинетте сақталады.',
    buy: 'Тапсырыс беру', buying: 'Рәсімделуде…', doneT: 'Тапсырыс жасалды', doneS: 'Тапсырыс жеке кабинетте сақталды. Мәртебесі админкада өзгереді.', orderNo: 'Нөмірі', status: 'Мәртебе', created: 'Жасалды',
    myOrders: 'Менің тапсырыстарым', continue: 'Сатып алуды жалғастыру', oneSize: 'бір өлшем', sizeL: 'өлшем', dec: 'Санын азайту', inc: 'Санын көбейту',
    loading: 'Каталог жүктелуде…', loadErr: 'Каталогты жүктеу мүмкін болмады. Сервер іске қосылған ба?', retry: 'Қайталау', soldOut: 'Қоймада жоқ',
    errors: { network: 'Сервермен байланыс жоқ. Қайта басыңыз — қайталама тапсырыс жасалмайды.', out_of_stock: 'Кейбір тауарлар таусылды. Санын азайтыңыз.', invalid_items: 'Себетте қолжетімсіз тауарлар бар. Оларды жойыңыз.', other: 'Тапсырыс рәсімделмеді. Қайталап көріңіз.' } },
  en: { filters: 'Filters', showN: 'Show', kicker: 'Paddock shop', title: 'Shop', lead: 'Official team kit at real F1 Store prices. No payment: “Place order” creates the order in your account straight away.',
    curA: 'Currency', rate: (r, d) => `National Bank of Kazakhstan rate, ${fmtDate(d)}: $1 = ₸${r}`, teamsA: 'Teams', all: 'All teams',
    cat: 'Category', cats: { all: 'Everything', cap: 'Caps', tee: 'T-shirts', polo: 'Polos', hoodie: 'Hoodies', jacket: 'Jackets', acc: 'Accessories' },
    price: 'Price', prices: { all: 'Any', lo: 'under $60', mid: '$60–120', hi: '$120 and up' }, clear: 'Clear filters',
    source: 'Prices are full official F1 Store prices (US$), before promo-code discounts. Updated 30.11.2026.',
    catalog: 'Catalogue', found: (n) => n + (n === 1 ? ' item' : ' items'), sort: 'Sort', sorts: { pop: 'Popular', asc: 'Price: low to high', desc: 'Price: high to low' }, size: 'Size',
    toCart: 'Add to cart', inCart: 'In cart', none: 'Nothing matches these filters.', added: 'Added:', openCart: 'Open cart',
    close: 'Close', remove: 'Remove', emptyCart: 'Your cart is empty.', items: 'Items', total: 'Total', noPay: 'No payment is taken — this is a demo. The order is saved to your account.',
    buy: 'Place order', buying: 'Placing order…', doneT: 'Order placed', doneS: 'Your order is saved in your account. Its status is updated from the admin panel.', orderNo: 'Number', status: 'Status', created: 'Created',
    myOrders: 'My orders', continue: 'Continue shopping', oneSize: 'one size', sizeL: 'size', dec: 'Decrease quantity', inc: 'Increase quantity',
    loading: 'Loading the catalogue…', loadErr: 'Couldn’t load the catalogue. Is the server running?', retry: 'Retry', soldOut: 'Sold out',
    errors: { network: 'No connection to the server. Press again — no duplicate order will be created.', out_of_stock: 'Some items ran out. Lower the quantity.', invalid_items: 'Your cart has unavailable items. Remove them.', other: 'Couldn’t place the order. Please try again.' } },
}

/** Иконки-заглушки вместо фото товаров (viewBox 0 0 64 64). */
export const ICON: Record<string, string> = {
  cap: 'M12 40 Q12 18 33 18 Q52 18 52 40 Z M8 40 H52 Q60 40 60 44 H8 Q4 44 8 40 Z M33 18 V14',
  tee: 'M23 12 L12 18 L6 29 L14 33 L18 27 V54 H46 V27 L50 33 L58 29 L52 18 L41 12 Q32 20 23 12 Z',
  polo: 'M23 12 L12 18 L6 29 L14 33 L18 27 V54 H46 V27 L50 33 L58 29 L52 18 L41 12 L32 22 Z M32 22 V31 M27 12 L32 22 L37 12',
  hoodie: 'M22 15 L12 21 L7 50 L15 52 L19 31 V56 H45 V31 L49 52 L57 50 L52 21 L42 15 M22 15 Q32 2 42 15 Q32 25 22 15 Z M28 40 H36',
  jacket: 'M22 12 L12 18 L7 50 L15 52 L19 30 V56 H45 V30 L49 52 L57 50 L52 18 L42 12 L32 19 Z M32 19 V56 M22 12 L28 20 M42 12 L36 20',
  acc: 'M18 22 H44 L41 54 H21 Z M16 22 H46 V16 H16 Z M44 30 Q54 32 44 42',
  helmet: 'M10 40 Q10 14 34 14 Q56 14 56 36 V44 H30 L26 38 H10 Z M28 28 H54',
}
export const iconOf = (sku: string, category: string) => (sku.includes('helmet') ? ICON.helmet : ICON[category])
