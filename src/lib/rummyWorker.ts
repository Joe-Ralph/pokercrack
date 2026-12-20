// Rummy worker: the pick/throw lookahead runs hundreds of hand searches, so keep it off the UI thread.

import { adviseRummy, type RummyAdvice, type RummyRequest } from './rummy'

export interface RummyMessage {
  id: number
  req: RummyRequest
}

export type RummyResponse = { id: number; advice: RummyAdvice } | { id: number; error: string }

self.onmessage = (e: MessageEvent<RummyMessage>) => {
  const { id, req } = e.data
  try {
    postMessage({ id, advice: adviseRummy(req) })
  } catch (err) {
    postMessage({ id, error: String(err) })
  }
}
