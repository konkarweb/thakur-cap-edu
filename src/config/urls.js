export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://thakurcapital.com').replace(/\/$/, '')
//export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'http://localhost').replace(/\/$/, '')

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || `${SITE_URL}/edu/api`).replace(/\/$/, '')

