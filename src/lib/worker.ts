// Analysis worker: streams equity progress, then runs the per-card outs sweep.

import { EquityJob, type EquityRequest, type EquityResult } from './equity'
import { analyzeCard, outCandidates, sortOuts, type OutInfo } from './outs'

export interface AnalyzeMessage {
  id: number
  equity: EquityRequest
  withOuts: boolean
}

export type WorkerResponse =
  | { id: number; kind: 'equity-progress'; result: EquityResult }
  | { id: number; kind: 'equity-done'; result: EquityResult }
  | { id: number; kind: 'outs-done'; outs: OutInfo[] }

let currentId = 0

const nextTick = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

self.onmessage = async (e: MessageEvent<AnalyzeMessage>) => {
  const msg = e.data
  currentId = msg.id

  const job = new EquityJob(msg.equity)
  while (!job.done) {
    job.step(16_384)
    if (currentId !== msg.id) return
    if (!job.done) {
      postMessage({ id: msg.id, kind: 'equity-progress', result: job.result() })
      await nextTick()
      if (currentId !== msg.id) return
    }
  }
  postMessage({ id: msg.id, kind: 'equity-done', result: job.result() })

  if (!msg.withOuts) return
  const boardLen = msg.equity.board.length
  if (boardLen !== 3 && boardLen !== 4) return

  const req = {
    hero: msg.equity.hero,
    board: msg.equity.board,
    opponents: msg.equity.opponents,
    rangePercent: msg.equity.rangePercent
  }
  const outs: OutInfo[] = []
  const candidates = outCandidates(req)
  for (let i = 0; i < candidates.length; i++) {
    outs.push(analyzeCard(req, candidates[i]))
    if (i % 4 === 3) {
      await nextTick()
      if (currentId !== msg.id) return
    }
  }
  postMessage({ id: msg.id, kind: 'outs-done', outs: sortOuts(outs) })
}
