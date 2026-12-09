/**
 * The shared "Add to Larder" shortcut.
 *
 * Apple only imports shortcuts that it has signed, which happens when someone
 * shares one from their iPhone as an iCloud link. So the shortcut is built once
 * (see SIRI_BUILD_STEPS), shared, and its link set here or in the
 * VITE_SIRI_SHORTCUT_URL environment variable. It holds no personal data: on
 * import, Shortcuts asks each person to paste their own Larder key.
 */
const FALLBACK_SHORTCUT_URL = ''

function validShortcutUrl(value: string | undefined): string | null {
  const url = value?.trim() ?? ''
  return /^https:\/\/www\.icloud\.com\/shortcuts\/[A-Za-z0-9]+\/?$/.test(url) ? url : null
}

export const SIRI_SHORTCUT_URL =
  validShortcutUrl(import.meta.env.VITE_SIRI_SHORTCUT_URL) ?? validShortcutUrl(FALLBACK_SHORTCUT_URL)

/** What to say. Shortcuts are triggered by their name. */
export const SIRI_PHRASE = 'Add to Larder'

/** A label for a new key, so the list of keys says which phone is which. */
export function deviceLabel(): string {
  const ua = navigator.userAgent
  const device = /iPad/.test(ua)
    ? 'iPad'
    : /iPhone/.test(ua)
      ? 'iPhone'
      : /Mac/.test(ua)
        ? 'Mac'
        : /Android/.test(ua)
          ? 'Android'
          : 'Device'
  const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  return `${device} · ${date}`
}
