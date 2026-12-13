import { useEffect } from 'react'
import { recordLmsUsage } from '../api/usage.api'
import { lmsNavigationEvent, lmsPlaybackEvent } from './lmsUsageActivity'

const minute = 60_000
const idleLimit = 3 * minute
const samplingInterval = 15_000

export default function useLmsUsageTracking(enabled) {
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    let lastInteraction = Date.now()
    let activeSince = lastInteraction
    let lastTick = lastInteraction
    let lastAttempt = 0
    let lastPlayback = 0
    const isVisible = () => document.visibilityState === 'visible'
    const reset = () => { activeSince = Date.now(); lastPlayback = 0 }
    const onInteraction = () => {
      if (!isVisible()) return
      const now = Date.now()
      if (now - lastInteraction >= idleLimit && now - lastPlayback > samplingInterval) activeSince = now
      lastInteraction = now
    }
    const onFocus = () => { reset(); onInteraction() }
    const onVisibility = () => { if (isVisible()) onFocus(); else reset() }
    const onPlayback = () => {
      if (!isVisible()) return
      const now = Date.now()
      if (now - lastPlayback > samplingInterval && now - lastInteraction >= idleLimit) activeSince = now
      lastPlayback = now
    }
    const events = ['pointerdown', 'keydown', 'wheel', 'scroll', 'touchstart', 'input', lmsNavigationEvent]
    events.forEach(event => document.addEventListener(event, onInteraction, { passive: true, capture: true }))
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener(lmsPlaybackEvent, onPlayback)
    const timer = setInterval(() => {
      const now = Date.now()
      const delayed = now - lastTick > samplingInterval * 2
      lastTick = now
      if (delayed || !isVisible() || (now - lastInteraction >= idleLimit && now - lastPlayback > samplingInterval)) { reset(); return }
      if (now - activeSince < minute || now - lastAttempt < minute) return
      lastAttempt = now
      recordLmsUsage(controller.signal).catch(error => {
        if (import.meta.env.DEV && !controller.signal.aborted) {
          console.warn('[LMS usage] Heartbeat failed:', error.response?.status ?? error.code ?? 'network error')
        }
      })
    }, samplingInterval)
    return () => {
      controller.abort()
      clearInterval(timer)
      events.forEach(event => document.removeEventListener(event, onInteraction, true))
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener(lmsPlaybackEvent, onPlayback)
    }
  }, [enabled])
}
