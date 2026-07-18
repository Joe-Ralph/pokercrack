// Named draw detection (flush draws, straight draws) for flop and turn boards.

import { SUIT_GLYPHS, cardRank, cardSuit, type Card } from './cards'
import { HandCat, evaluate, handCategory } from './evaluator'

export interface DrawInfo {
  name: string
  outs: number
}

function straightTop(mask: number): number {
  for (let top = 12; top >= 4; top--) {
    const need = 0b11111 << (top - 4)
    if ((mask & need) === need) return top
  }
  if ((mask & 0b1000000001111) === 0b1000000001111) return 3
  return -1
}

export function detectDraws(hero: [Card, Card], board: Card[]): DrawInfo[] {
  if (board.length < 3 || board.length > 4) return []
  const draws: DrawInfo[] = []
  const all = [...hero, ...board]
  const current = handCategory(evaluate(all))

  // Flush draw: exactly 4 of one suit, at least one from hero's hand
  if (current < HandCat.Flush) {
    const suitCount = [0, 0, 0, 0]
    const heroSuits = new Set([cardSuit(hero[0]), cardSuit(hero[1])])
    for (const c of all) suitCount[cardSuit(c)]++
    for (let s = 0; s < 4; s++) {
      if (suitCount[s] === 4 && heroSuits.has(s)) {
        draws.push({ name: `Flush draw (${SUIT_GLYPHS[s]})`, outs: 9 })
      }
    }
  }

  // Straight draw: ranks that would complete a straight involving a hero card
  if (current < HandCat.Straight) {
    let mask = 0
    const rankSeen = new Array(13).fill(0)
    for (const c of all) {
      mask |= 1 << cardRank(c)
      rankSeen[cardRank(c)]++
    }
    const heroRanks = new Set([cardRank(hero[0]), cardRank(hero[1])])

    const completing: number[] = []
    for (let x = 0; x < 13; x++) {
      if (mask & (1 << x)) continue
      const top = straightTop(mask | (1 << x))
      if (top < 0) continue
      const window = top === 3 && !(((mask | (1 << x)) >> 4) & 1)
        ? [12, 0, 1, 2, 3]
        : [top - 4, top - 3, top - 2, top - 1, top]
      const usesHero = window.some((r) => r !== x && heroRanks.has(r))
      if (usesHero) completing.push(x)
    }

    if (completing.length > 0) {
      const outs = completing.reduce((sum, r) => sum + (4 - rankSeen[r]), 0)
      const name =
        completing.length >= 2 ? 'Open-ended straight draw' : 'Gutshot straight draw'
      draws.push({ name, outs })
    }
  }

  return draws
}
