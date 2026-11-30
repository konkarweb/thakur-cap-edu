import { useSyncExternalStore } from 'react'

const key = 'thakur-lms-hide-fees'
const eventName = 'thakur-lms-fee-visibility'
const read = () => localStorage.getItem(key) === 'true'

function subscribe(listener) {
  window.addEventListener('storage', listener)
  window.addEventListener(eventName, listener)
  return () => {
    window.removeEventListener('storage', listener)
    window.removeEventListener(eventName, listener)
  }
}

export const useHideFees = () => useSyncExternalStore(subscribe, read)

export function setHideFees(hidden) {
  localStorage.setItem(key, String(hidden))
  window.dispatchEvent(new Event(eventName))
}
