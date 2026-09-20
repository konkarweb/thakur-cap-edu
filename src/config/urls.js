export const SITE_URL = (
  import.meta.env.VITE_SITE_URL ||
  (import.meta.env.DEV ? 'http://localhost' : 'https://thakurcapital.com')
).replace(/\/$/, '')

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || `${SITE_URL}/edu/api`).replace(/\/$/, '')
