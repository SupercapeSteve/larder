/**
 * Prices and budgets. One currency per household (`households.currency`);
 * when nobody has picked one, it's guessed from the device's region. Amounts
 * are shown in the device's own number style.
 */

export const CURRENCIES: ReadonlyArray<{ code: string; name: string }> = [
  { code: 'AUD', name: 'Australian dollar' },
  { code: 'NZD', name: 'New Zealand dollar' },
  { code: 'USD', name: 'US dollar' },
  { code: 'CAD', name: 'Canadian dollar' },
  { code: 'GBP', name: 'British pound' },
  { code: 'EUR', name: 'Euro' },
  { code: 'CHF', name: 'Swiss franc' },
  { code: 'SEK', name: 'Swedish krona' },
  { code: 'NOK', name: 'Norwegian krone' },
  { code: 'DKK', name: 'Danish krone' },
  { code: 'PLN', name: 'Polish złoty' },
  { code: 'JPY', name: 'Japanese yen' },
  { code: 'CNY', name: 'Chinese yuan' },
  { code: 'HKD', name: 'Hong Kong dollar' },
  { code: 'SGD', name: 'Singapore dollar' },
  { code: 'INR', name: 'Indian rupee' },
  { code: 'ZAR', name: 'South African rand' },
  { code: 'BRL', name: 'Brazilian real' },
  { code: 'MXN', name: 'Mexican peso' },
  { code: 'PHP', name: 'Philippine peso' },
  { code: 'KRW', name: 'South Korean won' },
  { code: 'AED', name: 'UAE dirham' },
]

const EURO_REGIONS = new Set(['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK'])
const BY_REGION: Record<string, string> = {
  AU: 'AUD', NZ: 'NZD', US: 'USD', CA: 'CAD', GB: 'GBP', UK: 'GBP', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK',
  PL: 'PLN', JP: 'JPY', CN: 'CNY', HK: 'HKD', SG: 'SGD', IN: 'INR', ZA: 'ZAR', BR: 'BRL', MX: 'MXN', PH: 'PHP',
  KR: 'KRW', AE: 'AED',
}

/** The device's likely currency, from its region ("en-AU" → AUD). */
export function guessCurrency(): string {
  const tags = typeof navigator !== 'undefined' ? [...(navigator.languages ?? []), navigator.language] : []
  for (const tag of tags) {
    const region = tag?.split(/[-_]/)[1]?.toUpperCase()
    if (!region) continue
    if (EURO_REGIONS.has(region)) return 'EUR'
    if (BY_REGION[region]) return BY_REGION[region]
  }
  return 'USD'
}

export function currencyOf(household: { currency?: string | null } | null | undefined): string {
  const code = household?.currency
  return code && /^[A-Z]{3}$/.test(code) ? code : guessCurrency()
}

const formatters = new Map<string, Intl.NumberFormat>()
function formatter(currency: string, whole: boolean): Intl.NumberFormat {
  const key = `${currency}:${whole}`
  let f = formatters.get(key)
  if (!f) {
    try {
      f = new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency,
        ...(whole ? { maximumFractionDigits: 0, minimumFractionDigits: 0 } : {}),
      })
    } catch {
      f = new Intl.NumberFormat(undefined, { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 })
    }
    formatters.set(key, f)
  }
  return f
}

/** "$12.50"; whole amounts drop the cents ("$500") when `compact`. */
export function formatMoney(amount: number, currency: string, compact = false): string {
  const whole = compact && Number.isInteger(amount)
  return formatter(currency, whole).format(amount)
}

/** The symbol on its own, for a field prefix: "$", "£", "€", "NZ$". */
export function currencySymbol(currency: string): string {
  try {
    const part = new Intl.NumberFormat(undefined, { style: 'currency', currency })
      .formatToParts(0)
      .find((p) => p.type === 'currency')
    return part?.value ?? currency
  } catch {
    return currency
  }
}

/**
 * Read what someone typed as a price: "12", "12.5", "$12.50", "12,50",
 * "1,299.00", "1.299,00". Empty → null; nonsense or negative → undefined.
 */
export function parseMoney(text: string): number | null | undefined {
  let s = text.replace(/[^\d.,-]/g, '')
  if (s.trim() === '') return text.trim() === '' ? null : undefined
  if (s.startsWith('-')) return undefined
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma > lastDot) {
    // "12,50" or "1.299,00": the comma is the decimal point if 1-2 digits follow it.
    const after = s.length - lastComma - 1
    s = after > 0 && after <= 2 ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  } else {
    s = s.replace(/,/g, '')
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return undefined
  const value = Math.round(Number(s) * 100) / 100
  return Number.isFinite(value) && value < 1_000_000_000 ? value : undefined
}

/** A price as it goes back into a text field. */
export function moneyInput(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return ''
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2)
}

/** Web links only; adds https:// to a bare "kmart.com.au/…". Null when not a link. */
export function normaliseLink(text: string): string | null | undefined {
  const t = text.trim()
  if (t === '') return null
  const withScheme = /^https?:\/\//i.test(t) ? t : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(t) ? `https://${t}` : null
  if (!withScheme || withScheme.length > 500 || /[\s<>"]/.test(withScheme)) return undefined
  try {
    const url = new URL(withScheme)
    return url.protocol === 'http:' || url.protocol === 'https:' ? withScheme : undefined
  } catch {
    return undefined
  }
}

/** "kmart.com.au" from a full link, for showing on a row. */
export function linkHost(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, '')
  } catch {
    return link
  }
}
