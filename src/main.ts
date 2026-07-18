import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import './app.css'
import { mount } from 'svelte'
import { registerSW } from 'virtual:pwa-register'
import App from './App.svelte'

registerSW({ immediate: true })

// Keep the screen awake mid-hand where supported.
async function requestWakeLock(): Promise<void> {
  try {
    if ('wakeLock' in navigator) {
      await navigator.wakeLock.request('screen')
    }
  } catch {
    // Wake lock is a nice-to-have; ignore denial (e.g. low battery mode).
  }
}
requestWakeLock()
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') requestWakeLock()
})

const app = mount(App, { target: document.getElementById('app')! })

export default app
