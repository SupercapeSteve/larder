/// <reference types="vite/client" />

declare const __APP_BUILD_ID__: string

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string
  /** VAPID application server key. Optional — push simply reports unsupported without it. */
  readonly VITE_VAPID_PUBLIC_KEY?: string
  /** iCloud link to the shared "Add to Larder" shortcut. See src/lib/siri.ts. */
  readonly VITE_SIRI_SHORTCUT_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
