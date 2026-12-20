import { describe, expect, it } from 'vitest'
import { makeCard } from './cards'
import {
  INDIAN_13,
  JOKER,
  adviseRummy,
  solveHand,
  unseenCounts,
  type Arrangement,
  type SolveContext
} from './rummy'

// 'Ah' = ace of hearts, 'Td' = ten of diamonds, 'JKR' = printed joker.
const c = (s: string): number => {
  if (s === 'JKR') return JOKER
  const r = '23456789TJQKA'.indexOf(s[0])
  const su = 'shdc'.indexOf(s[1])
  if (r < 0 || su < 0) throw new Error(`bad card ${s}`)
  return makeCard(r, su)
}
const h = (s: string): number[] => s.trim().split(/\s+/).map(c)
const ctx = (wild: string | null = null): SolveContext => ({
  rules: INDIAN_13,
  wildRank: INDIAN_13.wildRankFromCut(wild === null ? null : c(wild))
})
const kinds = (a: Arrangement) => a.melds.map((m) => m.kind).sort()

describe('rummy solver: scoring rules', () => {
  it('recognises a full declaration', () => {
    // pure 3-4-5♥, impure 6♠ JKR 8♠, set 9s, set Ks (4 cards)
    const a = solveHand(h('3h 4h 5h 6s JKR 8s 9s 9d 9c Ks Kh Kd Kc'), ctx())
    expect(a.canDeclare).toBe(true)
    expect(a.points).toBe(0)
    expect(kinds(a)).toEqual(['impure', 'pure', 'set', 'set'])
  })

  it('counts every card when there is no pure sequence, capped at 80', () => {
    const a = solveHand(h('2s 5s 9s Kh 3d 7d Jd 4c 8c Qc 6h Th Ah'), ctx())
    expect(a.pureSequences).toBe(0)
    expect(a.points).toBe(80)
    // 2+5+9+10+3+7+10+4+8+10+6+10+10 = 94 before the cap
    expect(a.rawPoints).toBe(94)
  })

  it('counts sets as loose cards until a second sequence exists', () => {
    // pure A-2-3♠ and three kings, nothing else sequential
    const a = solveHand(h('As 2s 3s Kd Kc Ks 4c 6d Jh 9c 2h 7d 5c'), ctx())
    expect(a.pureSequences).toBe(1)
    expect(a.sequences).toBe(1)
    // everything outside A-2-3♠ counts: 10*3 + 4+6+10+9+2+7+5 = 73
    expect(a.points).toBe(73)
  })

  it('scores only deadwood once a pure and a second sequence are in place', () => {
    const a = solveHand(h('As 2s 3s 7h 8h 9h Kd Kc Ks 4c 6d Jh Qc'), ctx())
    expect(a.pureSequences).toBe(2)
    expect(a.points).toBe(4 + 6 + 10 + 10)
    expect(a.deadwood.sort()).toEqual(h('4c 6d Jh Qc').sort())
  })
})

describe('rummy solver: sequences and sets', () => {
  it('plays the ace low and high, but never wraps K-A-2', () => {
    expect(solveHand(h('Qd Kd Ad 2h 3h 4h 7s 7c 7d 9s 5c Jh 8d'), ctx()).pureSequences).toBe(2)
    const wrap = solveHand(h('Kd Ad 2d 5h 6h 7h 9s 9c Jh Qs 3c 4s 8d'), ctx())
    expect(wrap.melds.some((m) => m.cards.includes(c('Kd')) && m.cards.includes(c('2d')))).toBe(false)
  })

  it('does not allow two cards of the same suit in a set', () => {
    // two decks: 7♥ 7♥ 7♠ is not a set
    const a = solveHand(h('7h 7h 7s 2c 3c 4c 9d Td Jd 5s Kh Qh 6c'), ctx())
    for (const m of a.melds.filter((m) => m.kind === 'set')) {
      const suits = m.cards.map((x) => x & 3)
      expect(new Set(suits).size).toBe(suits.length)
    }
  })

  it('uses both copies of a duplicated card', () => {
    // 5♥ twice: one in 4-5-6♥, one in 5-5-5 set
    const a = solveHand(h('4h 5h 6h 5h 5s 5d 9c Tc Jc Ks Kd Kc 2s'), ctx())
    expect(a.canDeclare).toBe(false)
    expect(a.deadwood).toEqual([c('2s')])
    expect(a.points).toBe(2)
  })

  it('keeps a sequence pure when the wild card sits in its own place', () => {
    // 6s are wild; 5-6-7♥ uses the 6♥ naturally, so it is still pure
    const a = solveHand(h('5h 6h 7h 9s Ts Kd Kc Ks 2c 4d 8d Ah Qc'), ctx('6s'))
    const run = a.melds.find((m) => m.cards.includes(c('5h')))!
    expect(run.kind).toBe('pure')
    expect(a.pureSequences).toBe(1)
  })

  it('uses wild cards as jokers', () => {
    // 6s wild: 9♠ 10♠ 6♣ (as J♠) is an impure sequence, K♦ K♣ 6♦ a set
    const a = solveHand(h('3h 4h 5h 9s Ts 6c Kd Kc 6d 7c 8c 9c Ah'), ctx('6s'))
    expect(a.canDeclare).toBe(false)
    expect(a.deadwood).toEqual([c('Ah')])
    expect(a.points).toBe(10)
  })

  it('makes aces wild when the cut card is a printed joker', () => {
    const a = solveHand(h('3h 4h 5h 9s Ts As Kd Kc Ad 7c 8c 9c 2s'), ctx('JKR'))
    expect(a.canDeclare).toBe(false)
    expect(a.deadwood).toEqual([c('2s')])
  })
})

describe('rummy advice', () => {
  it('declares from 14 cards when a throw completes the hand', () => {
    const adv = adviseRummy({
      hand: h('3h 4h 5h 6s 7s 8s 9d 9c 9h Ks Kh Kd Kc Qc'),
      open: null,
      cut: null
    })
    expect(adv.mode).toBe('discard')
    expect(adv.discards[0].canDeclare).toBe(true)
    expect(adv.discards[0].card).toBe(c('Qc'))
  })

  it('throws a loose high card, never a melded card or a joker', () => {
    const adv = adviseRummy({
      hand: h('3h 4h 5h 6s 7s 8s 9d 9c 9h JKR Kd 2c 4d Qc'),
      open: null,
      cut: null
    })
    const best = adv.discards[0].card
    expect([c('Kd'), c('Qc')]).toContain(best)
  })

  it('takes an open card that finishes a pure sequence', () => {
    const adv = adviseRummy({
      hand: h('3h 4h 9s Ts Js Kd Kc Ks 2c 4d 7c Qh 8d'),
      open: c('5h'),
      cut: c('6d')
    })
    expect(adv.mode).toBe('pick')
    expect(adv.pick!.take).toBe('open')
    expect(adv.pick!.openPoints).toBeLessThan(adv.current.points)
  })

  it('draws blind when the open card does nothing', () => {
    const adv = adviseRummy({
      hand: h('3h 4h 5h 9s Ts Js Kd Kc Ks 2c 4d 7c 8d'),
      open: c('Qh'),
      cut: c('6d')
    })
    expect(adv.pick!.take).toBe('closed')
  })

  it('always takes an open joker', () => {
    const adv = adviseRummy({
      hand: h('3h 4h 5h 9s Ts Js Kd Kc Ks 2c 4d 7c 8d'),
      open: c('6h'),
      cut: c('6d')
    })
    expect(adv.pick!.openIsJoker).toBe(true)
    expect(adv.pick!.take).toBe('open')
  })

  it('shows sets even before the sequence rule is met', () => {
    const adv = adviseRummy({ hand: h('Kd Kc Ks 7h 7s 7d 2c 4d 9s Jh 3c 5h Qd'), open: null, cut: null })
    expect(adv.rule).toBe('need-pure')
    expect(adv.grouping.melds.filter((m) => m.kind === 'set').length).toBe(2)
    expect(adv.current.points).toBe(80)
  })

  it('counts what is left in the closed deck', () => {
    const req = { hand: h('3h 4h 5h 9s Ts Js Kd Kc Ks 2c 4d 7c 8d'), open: c('Qh'), cut: c('6d') }
    const left = unseenCounts(req, INDIAN_13)
    expect(left[c('3h')]).toBe(1)
    expect(left[c('Qh')]).toBe(1)
    expect(left[c('6d')]).toBe(1)
    expect(left[c('Ah')]).toBe(2)
    expect(left[JOKER]).toBe(2)
  })
})

describe('hidden joker (revealed after the first pure sequence)', () => {
  it('treats no card as wild while the joker is hidden', () => {
    const adv = adviseRummy({ hand: h('5c 6c 7c 9s Ts Kd Kc Ks 2c 4d 8d Ah Qh'), open: null, cut: null, jokerHidden: true })
    expect(adv.wildRank).toBe(null)
    expect(adv.jokerHidden).toBe(true)
    expect(adv.current.pureSequences).toBe(1)
    expect(adv.revealReady).toBe(true)
  })

  it('waits to reveal until there is a pure sequence', () => {
    const adv = adviseRummy({ hand: h('5c 6c 9s Js Kd Kc Ks 2c 4d 8d Ah Qh 3s'), open: null, cut: null, jokerHidden: true })
    expect(adv.revealReady).toBe(false)
    expect(adv.rule).toBe('need-pure')
  })

  it('keeps the cards that can still make a pure sequence', () => {
    const adv = adviseRummy({
      hand: h('5h 6h 9s Js Kd Kc Ks 2c 4d 8c Qh Ad 3s 7d'),
      open: null,
      cut: null,
      jokerHidden: true
    })
    const best = adv.discards[0]
    expect([c('5h'), c('6h'), c('9s'), c('Js')]).not.toContain(best.card)
    const throw5h = adv.discards.find((d) => d.card === c('5h'))!
    expect(best.pureOuts).toBeGreaterThan(throw5h.pureOuts)
  })

  it('takes an open card that makes the first pure sequence', () => {
    const adv = adviseRummy({
      hand: h('5h 6h 9s Js Kd Kc Ks 2c 4d 8c Qh Ad 3s'),
      open: c('7h'),
      cut: null,
      jokerHidden: true
    })
    expect(adv.pick!.take).toBe('open')
    expect(adv.pick!.pureChance!.openCompletes).toBe(true)
  })

  it('draws blind when the open card does not help the first pure sequence', () => {
    const adv = adviseRummy({
      hand: h('5h 6h 9s Js Kd Kc Ks 2c 4d 8c Qh Ad 3s'),
      open: c('Kh'),
      cut: null,
      jokerHidden: true
    })
    expect(adv.pick!.take).toBe('closed')
    expect(adv.pick!.pureChance!.closed).toBeGreaterThan(adv.pick!.pureChance!.open)
  })

  it('uses the wild joker again once the cut card is entered', () => {
    const adv = adviseRummy({ hand: h('5c 6c 7c 9s Ts Kd Kc Ks 2c 4d 8d Ah Qh'), open: null, cut: c('2h'), jokerHidden: true })
    expect(adv.jokerHidden).toBe(false)
    expect(adv.wildRank).toBe(0)
  })
})
