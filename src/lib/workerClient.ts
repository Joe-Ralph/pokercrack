import type { EquityRequest, EquityResult } from './equity'
import type { OutInfo } from './outs'
import type { WorkerResponse } from './worker'

export interface AnalyzeCallbacks {
  onEquity: (result: EquityResult, done: boolean) => void
  onOuts: (outs: OutInfo[]) => void
}

const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })

let latestId = 0
let callbacks: AnalyzeCallbacks | null = null

worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
  const msg = e.data
  if (msg.id !== latestId || !callbacks) return
  if (msg.kind === 'equity-progress') callbacks.onEquity(msg.result, false)
  else if (msg.kind === 'equity-done') callbacks.onEquity(msg.result, true)
  else if (msg.kind === 'outs-done') callbacks.onOuts(msg.outs)
}

export function analyze(equity: EquityRequest, withOuts: boolean, cb: AnalyzeCallbacks): void {
  latestId++
  callbacks = cb
  worker.postMessage({ id: latestId, equity, withOuts })
}
