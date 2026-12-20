import type { RummyAdvice, RummyRequest } from './rummy'
import type { RummyResponse } from './rummyWorker'

let worker: Worker | null = null
let latestId = 0
let busy = false
let onResult: ((advice: RummyAdvice | null) => void) | null = null

function spawn(): Worker {
  const w = new Worker(new URL('./rummyWorker.ts', import.meta.url), { type: 'module' })
  w.onmessage = (e: MessageEvent<RummyResponse>) => {
    busy = false
    const msg = e.data
    if (msg.id !== latestId || !onResult) return
    onResult('advice' in msg ? msg.advice : null)
  }
  return w
}

/** Ask for advice; only the latest request's answer is delivered. */
export function adviseAsync(req: RummyRequest, cb: (advice: RummyAdvice | null) => void): void {
  latestId++
  onResult = cb
  // A search for an older hand is useless now: drop it rather than wait for it.
  if (worker && busy) {
    worker.terminate()
    worker = null
  }
  worker ??= spawn()
  busy = true
  worker.postMessage({ id: latestId, req: JSON.parse(JSON.stringify(req)) })
}
