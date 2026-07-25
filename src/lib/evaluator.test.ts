import { describe, expect, it } from 'vitest'
import { evaluate, handCategory, handName, HandCat } from './evaluator'
import { makeCard } from './cards'

// helper: parse 'As Kh Td 2c' style strings
const R: Record<string, number> = {
  '2': 0, '3': 1, '4': 2, '5': 3, '6': 4, '7': 5, '8': 6,
  '9': 7, T: 8, J: 9, Q: 10, K: 11, A: 12
}
const S: Record<string, number> = { s: 0, h: 1, d: 2, c: 3 }
const h = (str: string): number[] =>
  str.split(' ').map((c) => makeCard(R[c[0]], S[c[1]]))

describe('evaluate', () => {
  it('ranks categories in poker order', () => {
    const hands = [
      h('As Kd Qh 9c 7s 4d 2c'), // high card
      h('As Ad Qh 9c 7s 4d 2c'), // pair
      h('As Ad Qh Qc 7s 4d 2c'), // two pair
      h('As Ad Ah Qc 7s 4d 2c'), // trips
      h('As Kd Qh Jc Ts 4d 2c'), // straight
      h('As Ks Qs 9s 7s 4d 2c'), // flush
      h('As Ad Ah Qc Qs 4d 2c'), // full house
      h('As Ad Ah Ac 7s 4d 2c'), // quads
      h('As Ks Qs Js Ts 4d 2c') // royal flush
    ]
    const values = hands.map(evaluate)
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeGreaterThan(values[i - 1])
    }
    expect(handCategory(values[0])).toBe(HandCat.HighCard)
    expect(handCategory(values[8])).toBe(HandCat.StraightFlush)
  })

  it('finds the wheel straight and ranks it below a six-high straight', () => {
    const wheel = evaluate(h('As 2d 3h 4c 5s Kd 9c'))
    const sixHigh = evaluate(h('2s 3d 4h 5c 6s Kd 9c'))
    expect(handCategory(wheel)).toBe(HandCat.Straight)
    expect(sixHigh).toBeGreaterThan(wheel)
  })

  it('compares kickers correctly', () => {
    const kingKicker = evaluate(h('As Ad Kh 9c 7s 4d 2c'))
    const queenKicker = evaluate(h('As Ad Qh 9c 7s 4d 2c'))
    expect(kingKicker).toBeGreaterThan(queenKicker)
  })

  it('uses the best two pairs out of three', () => {
    const v = evaluate(h('As Ad Kh Kc 2s 2d Qc'))
    // Aces & Kings with Q kicker beats any interpretation using the twos
    expect(v).toBeGreaterThan(evaluate(h('As Ad Kh Kc 3s 4d Jc')))
    expect(handName(v)).toBe('Two Pair, Aces & Kings')
  })

  it('prefers full house from two sets of trips', () => {
    const v = evaluate(h('As Ad Ah Kc Ks Kd 2c'))
    expect(handCategory(v)).toBe(HandCat.FullHouse)
    expect(handName(v)).toBe('Full House, Aces over Kings')
  })

  it('detects straight flush over plain flush and straight', () => {
    const v = evaluate(h('9s 8s 7s 6s 5s Ad Ac'))
    expect(handCategory(v)).toBe(HandCat.StraightFlush)
  })

  it('names hands', () => {
    expect(handName(evaluate(h('As Ks Qs Js Ts 4d 2c')))).toBe('Royal Flush')
    expect(handName(evaluate(h('As Ad Qh 9c 7s 4d 2c')))).toBe('Pair of Aces')
    expect(handName(evaluate(h('As Kd Qh 9c 7s 4d 2c')))).toBe('Ace high')
  })

  it('works with 5 and 6 cards too', () => {
    expect(handCategory(evaluate(h('As Ad Qh 9c 7s')))).toBe(HandCat.Pair)
    expect(handCategory(evaluate(h('As Ad Ah Qc Qs 4d')))).toBe(HandCat.FullHouse)
  })
})
