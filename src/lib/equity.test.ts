import { describe, expect, it } from 'vitest'
import { computeEquity } from './equity'
import { decide } from './decision'
import { buildRange, chenScore } from './ranges'
import { detectDraws } from './draws'
import { makeCard } from './cards'

const R: Record<string, number> = {
  '2': 0, '3': 1, '4': 2, '5': 3, '6': 4, '7': 5, '8': 6,
  '9': 7, T: 8, J: 9, Q: 10, K: 11, A: 12
}
const S: Record<string, number> = { s: 0, h: 1, d: 2, c: 3 }
const h = (str: string): number[] =>
  str.split(' ').map((c) => makeCard(R[c[0]], S[c[1]]))

describe('computeEquity', () => {
  it('gives the nuts ~100% equity (exact path)', () => {
    // Royal flush on the river
    const r = computeEquity({
      hero: h('As Ks') as [number, number],
      board: h('Qs Js Ts 2d 3c'),
      opponents: 1,
      rangePercent: 100
    })
    expect(r.exact).toBe(true)
    expect(r.equity).toBeGreaterThan(0.99)
  })

  it('scores AA vs one random hand around 85% preflop (Monte Carlo)', () => {
    const r = computeEquity({
      hero: h('As Ad') as [number, number],
      board: [],
      opponents: 1,
      rangePercent: 100,
      samples: 40_000
    })
    expect(r.exact).toBe(false)
    expect(r.equity).toBeGreaterThan(0.81)
    expect(r.equity).toBeLessThan(0.89)
  })

  it('drops AA equity as opponents are added', () => {
    const vs1 = computeEquity({
      hero: h('As Ad') as [number, number],
      board: [],
      opponents: 1,
      rangePercent: 100,
      samples: 20_000
    })
    const vs4 = computeEquity({
      hero: h('As Ad') as [number, number],
      board: [],
      opponents: 4,
      rangePercent: 100,
      samples: 20_000
    })
    expect(vs4.equity).toBeLessThan(vs1.equity)
  })

  it('drops weak-hand equity against a tight range', () => {
    const vsRandom = computeEquity({
      hero: h('7s 2d') as [number, number],
      board: [],
      opponents: 1,
      rangePercent: 100,
      samples: 20_000
    })
    const vsTight = computeEquity({
      hero: h('7s 2d') as [number, number],
      board: [],
      opponents: 1,
      rangePercent: 10,
      samples: 20_000
    })
    expect(vsTight.equity).toBeLessThan(vsRandom.equity)
  })

  it('splits equity on a guaranteed chopped board', () => {
    // Board is a royal flush — everyone plays the board
    const r = computeEquity({
      hero: h('2s 3d') as [number, number],
      board: h('As Ks Qs Js Ts'),
      opponents: 1,
      rangePercent: 100
    })
    expect(r.equity).toBeGreaterThan(0.49)
    expect(r.equity).toBeLessThan(0.51)
    expect(r.tie).toBeGreaterThan(0.99)
  })
})

describe('ranges', () => {
  it('scores AA highest', () => {
    const aa = chenScore(makeCard(12, 0), makeCard(12, 1))
    const aks = chenScore(makeCard(12, 0), makeCard(11, 0))
    const seventwo = chenScore(makeCard(5, 0), makeCard(0, 1))
    expect(aa).toBeGreaterThan(aks)
    expect(aks).toBeGreaterThan(seventwo)
  })

  it('puts AA in a 5% range and 72o outside a 40% range', () => {
    const top5 = buildRange(5)
    const has = (list: [number, number][], a: number, b: number) =>
      list.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
    expect(has(top5, makeCard(12, 0), makeCard(12, 1))).toBe(true)
    const top40 = buildRange(40)
    expect(has(top40, makeCard(5, 0), makeCard(0, 1))).toBe(false)
  })
})

describe('decide', () => {
  it('folds weak equity into a pot-size bet', () => {
    const d = decide({
      equity: 0.11, betFraction: 1, pot: 0, opponents: 2, street: 'flop', rangeLabel: 'random'
    })
    expect(d.action).toBe('FOLD')
    expect(d.required).toBeCloseTo(1 / 3, 5)
  })

  it('calls a half-pot bet when equity clears 25%', () => {
    const d = decide({
      equity: 0.31, betFraction: 0.5, pot: 0, opponents: 2, street: 'turn', rangeLabel: 'random'
    })
    expect(d.action).toBe('CALL')
    expect(d.required).toBeCloseTo(0.25, 5)
    expect(d.ev).toBeNull() // no pot amount given
  })

  it('computes $ EV when a pot amount is set', () => {
    const d = decide({
      equity: 0.31, betFraction: 0.5, pot: 100, opponents: 2, street: 'turn', rangeLabel: 'random'
    })
    // call $50 into a final pot of $200: 0.31*200 - 50 = 12
    expect(d.ev).toBeCloseTo(12, 5)
  })

  it('raises with crushing equity', () => {
    const d = decide({
      equity: 0.8, betFraction: 1 / 3, pot: 0, opponents: 1, street: 'river', rangeLabel: 'random'
    })
    expect(d.action).toBe('RAISE')
  })

  it('checks a weak hand with no bet to face', () => {
    const d = decide({
      equity: 0.2, betFraction: 0, pot: 100, opponents: 1, street: 'flop', rangeLabel: 'random'
    })
    expect(d.action).toBe('CHECK')
    expect(d.assumption).toContain('no bet to you')
  })
})

describe('detectDraws', () => {
  it('finds a flush draw', () => {
    const draws = detectDraws(h('Ah Kh') as [number, number], h('Qh 7h 2s'))
    expect(draws.some((d) => d.name.includes('Flush draw'))).toBe(true)
  })

  it('finds an open-ended straight draw', () => {
    const draws = detectDraws(h('9s 8d') as [number, number], h('7h 6c 2s'))
    const sd = draws.find((d) => d.name.includes('straight'))
    expect(sd).toBeDefined()
    expect(sd!.name).toContain('Open-ended')
    expect(sd!.outs).toBe(8)
  })

  it('finds a gutshot', () => {
    const draws = detectDraws(h('9s 8d') as [number, number], h('6h 5c As'))
    const sd = draws.find((d) => d.name.includes('straight'))
    expect(sd).toBeDefined()
    expect(sd!.name).toContain('Gutshot')
    expect(sd!.outs).toBe(4)
  })

  it('reports no draws on a made flush', () => {
    const draws = detectDraws(h('Ah Kh') as [number, number], h('Qh 7h 2h'))
    expect(draws.length).toBe(0)
  })
})
