// Hand evaluator for 5, 6 or 7 cards. Returns an int where greater = stronger hand.
// Encoding: category << 20 | up to five 4-bit rank tiebreakers (high to low).

import { RANK_NAMES, RANK_PLURALS } from './cards'

export const enum HandCat {
  HighCard = 0,
  Pair = 1,
  TwoPair = 2,
  Trips = 3,
  Straight = 4,
  Flush = 5,
  FullHouse = 6,
  Quads = 7,
  StraightFlush = 8
}

export const CAT_NAMES = [
  'High Card', 'Pair', 'Two Pair', 'Three of a Kind', 'Straight',
  'Flush', 'Full House', 'Four of a Kind', 'Straight Flush'
] as const

const WHEEL = 0b1000000001111 // A,2,3,4,5

// Highest straight top-rank in a 13-bit rank mask, or -1. Wheel returns 3 (the five).
function straightTop(mask: number): number {
  for (let top = 12; top >= 4; top--) {
    const need = 0b11111 << (top - 4)
    if ((mask & need) === need) return top
  }
  if ((mask & WHEEL) === WHEEL) return 3
  return -1
}

// Pack the top five set bits of a rank mask into five descending nibbles.
function top5(mask: number): number {
  let out = 0
  let shift = 16
  for (let r = 12; r >= 0 && shift >= 0; r--) {
    if (mask & (1 << r)) {
      out |= r << shift
      shift -= 4
    }
  }
  return out
}

// Top `n` set bits of mask, excluding nothing, packed from `startShift` downward.
function kickers(mask: number, n: number, startShift: number): number {
  let out = 0
  let shift = startShift
  for (let r = 12; r >= 0 && n > 0; r--) {
    if (mask & (1 << r)) {
      out |= r << shift
      shift -= 4
      n--
    }
  }
  return out
}

const rankCount = new Int8Array(13)
const suitCount = new Int8Array(4)
const suitMask = new Int32Array(4)

export function evaluate(cards: ArrayLike<number>): number {
  rankCount.fill(0)
  suitCount.fill(0)
  suitMask.fill(0)
  let rankMask = 0

  for (let i = 0; i < cards.length; i++) {
    const c = cards[i]
    const r = c >> 2
    const s = c & 3
    rankCount[r]++
    suitCount[s]++
    suitMask[s] |= 1 << r
    rankMask |= 1 << r
  }

  // Flush (in 5-7 cards a flush rules out quads/full house, so this early path is safe)
  for (let s = 0; s < 4; s++) {
    if (suitCount[s] >= 5) {
      const sf = straightTop(suitMask[s])
      if (sf >= 0) return (HandCat.StraightFlush << 20) | (sf << 16)
      return (HandCat.Flush << 20) | top5(suitMask[s])
    }
  }

  let quad = -1
  let trips = -1
  let trips2 = -1
  let pairHi = -1
  let pairLo = -1
  let pair3 = -1
  for (let r = 12; r >= 0; r--) {
    const n = rankCount[r]
    if (n === 4) quad = r
    else if (n === 3) {
      if (trips < 0) trips = r
      else if (trips2 < 0) trips2 = r
    } else if (n === 2) {
      if (pairHi < 0) pairHi = r
      else if (pairLo < 0) pairLo = r
      else if (pair3 < 0) pair3 = r
    }
  }

  if (quad >= 0) {
    const kickerMask = rankMask & ~(1 << quad)
    return (HandCat.Quads << 20) | (quad << 16) | kickers(kickerMask, 1, 12)
  }

  const fhPair = Math.max(trips2, pairHi)
  if (trips >= 0 && fhPair >= 0) {
    return (HandCat.FullHouse << 20) | (trips << 16) | (fhPair << 12)
  }

  const st = straightTop(rankMask)
  if (st >= 0) return (HandCat.Straight << 20) | (st << 16)

  if (trips >= 0) {
    const kickerMask = rankMask & ~(1 << trips)
    return (HandCat.Trips << 20) | (trips << 16) | kickers(kickerMask, 2, 12)
  }

  if (pairHi >= 0 && pairLo >= 0) {
    const kickerMask = rankMask & ~(1 << pairHi) & ~(1 << pairLo)
    return (HandCat.TwoPair << 20) | (pairHi << 16) | (pairLo << 12) | kickers(kickerMask, 1, 8)
  }

  if (pairHi >= 0) {
    const kickerMask = rankMask & ~(1 << pairHi)
    return (HandCat.Pair << 20) | (pairHi << 16) | kickers(kickerMask, 3, 12)
  }

  return (HandCat.HighCard << 20) | top5(rankMask)
}

export const handCategory = (value: number): HandCat => (value >> 20) as HandCat

const nib = (value: number, i: number): number => (value >> (16 - 4 * i)) & 0xf

export function handName(value: number): string {
  const cat = handCategory(value)
  const r0 = nib(value, 0)
  const r1 = nib(value, 1)
  switch (cat) {
    case HandCat.StraightFlush:
      return r0 === 12 ? 'Royal Flush' : `Straight Flush, ${RANK_NAMES[r0]} high`
    case HandCat.Quads:
      return `Four of a Kind, ${RANK_PLURALS[r0]}`
    case HandCat.FullHouse:
      return `Full House, ${RANK_PLURALS[r0]} over ${RANK_PLURALS[r1]}`
    case HandCat.Flush:
      return `Flush, ${RANK_NAMES[r0]} high`
    case HandCat.Straight:
      return `Straight, ${RANK_NAMES[r0]} high`
    case HandCat.Trips:
      return `Three of a Kind, ${RANK_PLURALS[r0]}`
    case HandCat.TwoPair:
      return `Two Pair, ${RANK_PLURALS[r0]} & ${RANK_PLURALS[r1]}`
    case HandCat.Pair:
      return `Pair of ${RANK_PLURALS[r0]}`
    default:
      return `${RANK_NAMES[r0]} high`
  }
}
