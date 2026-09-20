import React, { useEffect, useState } from 'react'

const PwaInstallPrompt = () => {
  const [installEvent, setInstallEvent] = useState(null)
  const [showIos, setShowIos] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
    const dismissed = sessionStorage.getItem('pwa-install-dismissed') === '1'
    if (standalone || dismissed) return

    const userAgent = window.navigator.userAgent
    const ios = /iphone|ipad|ipod/i.test(userAgent)
    const safari = /safari/i.test(userAgent) && !/crios|fxios|edgios/i.test(userAgent)
    if (ios && safari) {
      const timer = window.setTimeout(() => { setShowIos(true); setVisible(true) }, 1800)
      return () => window.clearTimeout(timer)
    }

    const beforeInstall = (event) => { event.preventDefault(); setInstallEvent(event); setVisible(true) }
    window.addEventListener('beforeinstallprompt', beforeInstall)
    return () => window.removeEventListener('beforeinstallprompt', beforeInstall)
  }, [])

  const dismiss = () => { sessionStorage.setItem('pwa-install-dismissed', '1'); setVisible(false) }
  const install = async () => {
    if (!installEvent) return
    await installEvent.prompt()
    const choice = await installEvent.userChoice
    if (choice.outcome === 'accepted') setVisible(false)
    setInstallEvent(null)
  }

  if (!visible) return null
  return <aside className="pwa-install-prompt" aria-label="Install Thakur Capital Learning">
    <img src="/icons/apple-touch-icon.png" alt="" />
    <div><strong>Install TC Learning</strong>{showIos ? <p>In Safari, tap <b>Share</b> <span aria-hidden="true">▱↑</span>, then select <b>Add to Home Screen</b>.</p> : <p>Install the LMS for fast access from your home screen.</p>}</div>
    {!showIos && <button type="button" className="pwa-install-action" onClick={install}>Install</button>}
    <button type="button" className="pwa-install-close" onClick={dismiss} aria-label="Dismiss installation prompt">×</button>
  </aside>
}

export default PwaInstallPrompt
