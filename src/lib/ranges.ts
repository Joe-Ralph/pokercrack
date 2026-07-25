// Opponent preflop ranges. A range is the top X% of all 1326 hole-card combos,
// ranked by the Chen formula — a coarse but standard preflop strength heuristic.

import { cardRank, cardSuit, type Card } from './cards'

export function chenScore(c1: Card, c2: Card): number {
  const r1 = Math.max(cardRank(c1), cardRank(c2))
  const r2 = Math.min(cardRank(c1), cardRank(c2))
  const suited = cardSuit(c1) === cardSuit(c2)

  const highPoints = (r: number): number => {
    if (r === 12) return 10 // A
    if (r === 11) return 8 // K
    if (r === 10) return 7 // Q
    if (r === 9) return 6 // J
    return (r + 2) / 2
  }

  let score: number
  if (r1 === r2) {
    score = Math.max(5, highPoints(r1) * 2)
  } else {
    score = highPoints(r1)
    const gap = r1 - r2 - 1
    if (gap === 1) score -= 1
    else if (gap === 2) score -= 2
    else if (gap === 3) score -= 4
    else if (gap >= 4) score -= 5
    if (gap <= 1 && r1 < 10) score += 1 // connectors below queen can straighten both ways
    if (suited) score += 2
  }
  return score
}

export interface RangePreset {
  label: string
  percent: number
}

export const RANGE_PRESETS: RangePreset[] = [
  { label: 'Random', percent: 100 },
  { label: 'Loose', percent: 40 },
  { label: 'Tight', percent: 15 },
  { label: 'V.Tight', percent: 5 }
]

const cache = new Map<number, [Card, Card][]>()

export function buildRange(percent: number): [Card, Card][] {
  const cached = cache.get(percent)
  if (cached) return cached

  const combos: { pair: [Card, Card]; score: number }[] = []
  for (let a = 0; a < 52; a++) {
    for (let b = a + 1; b < 52; b++) {
      combos.push({ pair: [a, b], score: chenScore(a, b) })
    }
  }
  combos.sort((x, y) => y.score - x.score)
  const n = Math.max(1, Math.round((combos.length * percent) / 100))
  const range = combos.slice(0, n).map((c) => c.pair)
  cache.set(percent, range)
  return range
}
