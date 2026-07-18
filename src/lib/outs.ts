// Next-card analysis: for every unseen card, what does it do to hero's hand and equity?

import { type Card } from './cards'
import { evaluate } from './evaluator'
import { computeEquity } from './equity'

export type OutClass = 'win' | 'trap' | 'blank'

export interface OutInfo {
  card: Card
  equityAfter: number
  improved: boolean
  cls: OutClass
}

export interface OutsRequest {
  hero: [Card, Card]
  board: Card[] // 3 or 4 cards
  opponents: number
  rangePercent: number
  samplesPerCard?: number
}

export function outCandidates(req: OutsRequest): Card[] {
  const known = new Set<Card>([...req.hero, ...req.board])
  const cands: Card[] = []
  for (let c = 0; c < 52; c++) if (!known.has(c)) cands.push(c)
  return cands
}

export function analyzeCard(req: OutsRequest, card: Card): OutInfo {
  const before = evaluate([...req.hero, ...req.board])
  const after = evaluate([...req.hero, ...req.board, card])
  const improved = after >> 20 > before >> 20

  const { equity } = computeEquity({
    hero: req.hero,
    board: [...req.board, card],
    opponents: req.opponents,
    rangePercent: req.rangePercent,
    samples: req.samplesPerCard ?? 1_500
  })

  const cls: OutClass = improved && equity >= 0.5 ? 'win' : improved ? 'trap' : 'blank'
  return { card, equityAfter: equity, improved, cls }
}

export function sortOuts(outs: OutInfo[]): OutInfo[] {
  const order: Record<OutClass, number> = { win: 0, trap: 1, blank: 2 }
  return [...outs].sort(
    (a, b) => order[a.cls] - order[b.cls] || b.equityAfter - a.equityAfter
  )
}
