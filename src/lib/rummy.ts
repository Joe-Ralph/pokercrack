// Rummy best-play solver.
//
// Cards reuse the poker model (0..51, rank = c >> 2 with 0='2' .. 12='A', suit = c & 3)
// plus JOKER = 52 for a printed joker. A rummy hand is a multiset: with two decks the
// same card can appear twice.
//
// The rules live in a RummyRules object so other variants (21-card, points/pool
// scoring, different card values) can be plugged in without touching the search.

import { RANK_CHARS, SUIT_GLYPHS, cardRank, cardSuit, makeCard } from './cards'

export const JOKER = 52
export const CARD_TYPES = 53

export interface RummyRules {
  id: string
  name: string
  /** Cards held between turns (you hold one more after picking). */
  handSize: number
  /** Standard 52-card decks in the shoe. */
  decks: number
  /** Printed jokers in the shoe. */
  printedJokers: number
  /** Penalty cap for a losing hand. */
  maxPoints: number
  /** A valid declaration needs at least this many pure (joker-free) sequences… */
  minPureSequences: number
  /** …and at least this many sequences in total (pure + impure). */
  minSequences: number
  /** Largest set allowed (one card per suit). */
  maxSetSize: number
  /** Penalty value of a natural, non-joker card. */
  cardValue: (card: number) => number
  /** Which rank the face-up cut card makes wild (null = no wild joker). */
  wildRankFromCut: (cut: number | null) => number | null
}

/** 13-card Indian rummy, two decks, printed jokers plus a cut (wild) joker, 80-point cap. */
export const INDIAN_13: RummyRules = {
  id: 'indian-13',
  name: '13-card Indian rummy',
  handSize: 13,
  decks: 2,
  printedJokers: 2,
  maxPoints: 80,
  minPureSequences: 1,
  minSequences: 2,
  maxSetSize: 4,
  // A, K, Q, J = 10; number cards at face value.
  cardValue: (c) => (cardRank(c) >= 8 ? 10 : cardRank(c) + 2),
  // A printed joker as the cut card makes aces wild (the common house rule).
  wildRankFromCut: (cut) => (cut === null ? null : cut === JOKER ? 12 : cardRank(cut))
}

export const RUMMY_VARIANTS: readonly RummyRules[] = [INDIAN_13]

export type MeldKind = 'pure' | 'impure' | 'set'

export interface Meld {
  kind: MeldKind
  /** Cards in play order (sequences low to high). */
  cards: number[]
  /** Parallel to cards: true where the card stands in as a joker. */
  asJoker: boolean[]
}

export interface Arrangement {
  melds: Meld[]
  /** Natural cards left over (they count as points). */
  deadwood: number[]
  /** Jokers not placed in a meld (worth 0; can top up any impure meld). */
  spareJokers: number[]
  /** The card thrown away when solving a 14-card hand, else null. */
  discard: number | null
  points: number
  /** Points before the cap. */
  rawPoints: number
  pureSequences: number
  sequences: number
  canDeclare: boolean
}

export interface SolveContext {
  rules: RummyRules
  wildRank: number | null
}

// ---------------------------------------------------------------- helpers

export const isJokerCard = (c: number, wildRank: number | null): boolean =>
  c === JOKER || (wildRank !== null && cardRank(c) === wildRank)

export function rummyCardLabel(c: number): string {
  return c === JOKER ? 'JKR' : `${RANK_CHARS[cardRank(c)]}${SUIT_GLYPHS[cardSuit(c)]}`
}

/** Sequence positions: 0 = ace low, 1..12 = '2'..'K', 13 = ace high. */
const posToRank = (p: number): number => (p === 0 || p === 13 ? 12 : p - 1)
const positionsOf = (rank: number): number[] => (rank === 12 ? [0, 13] : [rank + 1])

export function toCounts(cards: readonly number[]): Int8Array {
  const counts = new Int8Array(CARD_TYPES)
  for (const c of cards) counts[c]++
  return counts
}

function valueOf(c: number, ctx: SolveContext): number {
  return isJokerCard(c, ctx.wildRank) ? 0 : ctx.rules.cardValue(c)
}

// ---------------------------------------------------------------- the search
//
// Points depend on which rule is met:
//   A. enough pure + total sequences: points = deadwood only
//   B. a pure sequence but not enough sequences: everything outside the pure sequence counts
//   C. no pure sequence: everything counts
// B and C are cheap to work out directly; the search below only hunts for the best
// arrangement that meets A, pruning any branch whose deadwood already beats the best.

interface Work {
  ctx: SolveContext
  counts: Int8Array
  flexTypes: number[]
  freeDiscard: boolean
  // running stack
  melds: Meld[]
  dead: number[]
  deadValue: number
  discard: number | null
  bestPoints: number
  bestDeclare: boolean
  best: Arrangement | null
}

function leaf(w: Work): void {
  const { ctx, counts, flexTypes } = w
  let pure = 0
  let seqs = 0
  let absorber = false
  for (const m of w.melds) {
    if (m.kind === 'pure') {
      pure++
      seqs++
    } else {
      if (m.kind === 'impure') seqs++
      if (m.kind === 'impure' || m.cards.length < ctx.rules.maxSetSize) absorber = true
    }
  }
  const { rules } = ctx
  if (pure < rules.minPureSequences || seqs < rules.minSequences) return

  let discard = w.discard
  const spare: number[] = []
  for (const t of flexTypes) for (let i = 0; i < counts[t]; i++) spare.push(t)
  if (w.freeDiscard && discard === null) {
    // Must throw something and only jokers are free: throw a wild card before a printed one.
    if (spare.length === 0) return
    spare.sort((a, b) => (a === JOKER ? 1 : 0) - (b === JOKER ? 1 : 0) || b - a)
    discard = spare.shift()!
  }

  const points = Math.min(w.deadValue, rules.maxPoints)
  // Spare jokers need a home: an impure meld or a short set, or a second pure
  // sequence that can turn impure without breaking the pure requirement.
  const spareOk = spare.length === 0 || absorber || pure > rules.minPureSequences
  const canDeclare = w.dead.length === 0 && spareOk
  if (points > w.bestPoints) return
  if (w.best !== null && points === w.bestPoints) {
    if (w.bestDeclare && !canDeclare) return
    if (w.bestDeclare === canDeclare && w.dead.length >= w.best.deadwood.length) return
  }
  w.bestPoints = points
  w.bestDeclare = canDeclare
  w.best = {
    melds: w.melds.map((m) => ({ kind: m.kind, cards: [...m.cards], asJoker: [...m.asJoker] })),
    deadwood: [...w.dead],
    spareJokers: spare,
    discard,
    points,
    rawPoints: w.deadValue,
    pureSequences: pure,
    sequences: seqs,
    canDeclare
  }
}

/** All ways to take `k` jokers from the flex pool (multiset combinations). */
function jokerCombos(w: Work, k: number): number[][] {
  const out: number[][] = []
  const pick: number[] = []
  const rec = (from: number, left: number) => {
    if (left === 0) {
      out.push([...pick])
      return
    }
    for (let i = from; i < w.flexTypes.length; i++) {
      const t = w.flexTypes[i]
      if (w.counts[t] === 0) continue
      w.counts[t]--
      pick.push(t)
      rec(i, left - 1)
      pick.pop()
      w.counts[t]++
    }
  }
  rec(0, k)
  return out
}

function flexAvailable(w: Work): number {
  let n = 0
  for (const t of w.flexTypes) n += w.counts[t]
  return n
}

interface Candidate {
  kind: MeldKind
  /** Natural cards (besides the anchor) taken from counts. */
  naturals: number[]
  /** Slots in play order: a card, or -1 for a joker fill. */
  slots: number[]
  jokers: number
}

function candidates(w: Work, t: number): Candidate[] {
  const { counts } = w
  const rank = cardRank(t)
  const suit = cardSuit(t)
  const flex = flexAvailable(w)
  const out: Candidate[] = []
  const seen = new Set<string>()
  const maxLen = w.ctx.rules.handSize

  // Sequences through t, same suit.
  for (const P of positionsOf(rank)) {
    for (let a = Math.max(0, P - (maxLen - 1)); a <= P; a++) {
      for (let b = Math.max(a + 2, P); b <= 13 && b - a + 1 <= maxLen; b++) {
        const slots: number[] = []
        const naturals: number[] = []
        let jokers = 0
        let ok = true
        // Temporarily take naturals so duplicates are respected.
        for (let p = a; p <= b; p++) {
          if (p === P) {
            slots.push(t)
            continue
          }
          const c = makeCard(posToRank(p), suit)
          if (c === t) {
            ok = false // ace at both ends of one run
            break
          }
          if (counts[c] > 0) {
            counts[c]--
            naturals.push(c)
            slots.push(c)
          } else {
            jokers++
            slots.push(-1)
          }
        }
        for (const c of naturals) counts[c]++
        if (!ok || jokers > flex) continue
        // Joker-padded ends only make sense on a minimum-length run.
        const len = b - a + 1
        if (len > 3 && (slots[0] === -1 || slots[len - 1] === -1)) continue
        const sig = `s${[...naturals].sort((x, y) => x - y).join(',')}|${jokers}`
        if (seen.has(sig)) continue
        seen.add(sig)
        out.push({ kind: jokers === 0 ? 'pure' : 'impure', naturals, slots, jokers })
      }
    }
  }

  // Sets: same rank, distinct suits.
  const others: number[] = []
  for (let s = 0; s < 4; s++) {
    if (s === suit) continue
    const c = makeCard(rank, s)
    if (counts[c] > 0) others.push(c)
  }
  const maxSet = w.ctx.rules.maxSetSize
  for (let mask = 0; mask < 1 << others.length; mask++) {
    const naturals = others.filter((_, i) => mask & (1 << i))
    const n = 1 + naturals.length
    if (n > maxSet) continue
    const jokers = n >= 3 ? 0 : 3 - n
    if (jokers > flex) continue
    out.push({
      kind: 'set',
      naturals,
      slots: [t, ...naturals, ...Array(jokers).fill(-1)],
      jokers
    })
  }
  return out
}

function dfs(w: Work, from: number): void {
  const { counts, ctx } = w
  // High cards first: their deadwood cost is largest, so bad branches die early.
  let t = from
  while (t >= 0 && (counts[t] === 0 || isJokerCard(t, ctx.wildRank))) t--
  if (t < 0) {
    leaf(w)
    return
  }

  counts[t]--

  // Option: any meld containing it.
  for (const cand of candidates(w, t)) {
    for (const c of cand.naturals) counts[c]--
    const combos = cand.jokers > 0 ? jokerCombos(w, cand.jokers) : [[]]
    for (const combo of combos) {
      for (const j of combo) counts[j]--
      let ji = 0
      const cards: number[] = []
      const asJoker: boolean[] = []
      for (const s of cand.slots) {
        if (s === -1) {
          cards.push(combo[ji++])
          asJoker.push(true)
        } else {
          cards.push(s)
          asJoker.push(false)
        }
      }
      w.melds.push({ kind: cand.kind, cards, asJoker })
      dfs(w, t)
      w.melds.pop()
      for (const j of combo) counts[j]++
    }
    for (const c of cand.naturals) counts[c]++
  }

  // Option: throw it (hands holding one card too many).
  if (w.freeDiscard && w.discard === null) {
    w.discard = t
    dfs(w, t)
    w.discard = null
  }

  // Option: leave it as deadwood, if that can still beat the best so far.
  const v = valueOf(t, ctx)
  if (w.deadValue + v <= w.bestPoints) {
    w.dead.push(t)
    w.deadValue += v
    dfs(w, t)
    w.deadValue -= v
    w.dead.pop()
  }

  counts[t]++
}

/** Best arrangement when the sequence rule is not met (rules B and C above). */
function fallback(cards: readonly number[], ctx: SolveContext, freeDiscard: boolean): Arrangement {
  const { rules } = ctx
  const counts = toCounts(cards)

  const build = (pure: number[] | null): Arrangement => {
    const rest = [...cards]
    if (pure) for (const c of pure) rest.splice(rest.indexOf(c), 1)
    let discard: number | null = null
    if (freeDiscard) {
      // Throw the costliest card; with none, a joker.
      let bestIdx = -1
      let bestVal = -1
      rest.forEach((c, i) => {
        const v = valueOf(c, ctx)
        if (v > bestVal || (v === bestVal && !isJokerCard(c, ctx.wildRank) && bestIdx >= 0 && isJokerCard(rest[bestIdx], ctx.wildRank))) {
          bestVal = v
          bestIdx = i
        }
      })
      if (bestIdx >= 0) discard = rest.splice(bestIdx, 1)[0]
    }
    const dead = rest.filter((c) => !isJokerCard(c, ctx.wildRank))
    const spare = rest.filter((c) => isJokerCard(c, ctx.wildRank))
    const raw = dead.reduce((a, c) => a + valueOf(c, ctx), 0)
    return {
      melds: pure ? [{ kind: 'pure', cards: pure, asJoker: pure.map(() => false) }] : [],
      deadwood: dead,
      spareJokers: spare,
      discard,
      points: Math.min(raw, rules.maxPoints),
      rawPoints: raw,
      pureSequences: pure ? 1 : 0,
      sequences: pure ? 1 : 0,
      canDeclare: false
    }
  }

  let best = build(null)
  if (rules.minPureSequences <= 1) {
    for (let suit = 0; suit < 4; suit++) {
      for (let a = 0; a <= 11; a++) {
        const run: number[] = []
        for (let b = a; b <= 13 && b - a < rules.handSize; b++) {
          const c = makeCard(posToRank(b), suit)
          if (counts[c] === 0 || run.includes(c)) break
          run.push(c)
          if (run.length >= 3) {
            const cand = build([...run])
            if (cand.rawPoints < best.rawPoints) best = cand
          }
        }
      }
    }
  }
  return best
}

/**
 * Best grouping of a hand. With `freeDiscard`, the hand holds one card too many and
 * the solver also chooses which card to throw.
 */
export function solveHand(cards: readonly number[], ctx: SolveContext, freeDiscard = false): Arrangement {
  const fb = fallback(cards, ctx, freeDiscard)
  const counts = toCounts(cards)
  const flexTypes: number[] = []
  if (ctx.wildRank !== null) for (let s = 0; s < 4; s++) flexTypes.push(makeCard(ctx.wildRank, s))
  flexTypes.push(JOKER)
  const w: Work = {
    ctx,
    counts,
    flexTypes,
    freeDiscard,
    melds: [],
    dead: [],
    deadValue: 0,
    discard: null,
    bestPoints: fb.points,
    bestDeclare: false,
    best: null
  }
  dfs(w, 51)
  return w.best ?? fb
}

// ---------------------------------------------------------------- advice

export interface RummyRequest {
  /** Your cards: handSize cards, or handSize + 1 after picking. */
  hand: number[]
  /** Top card of the open (discard) pile, if any. */
  open: number | null
  /** The face-up cut card that sets the wild joker, if any. */
  cut: number | null
  /** Extra cards you know are out of the closed deck (other discards). */
  seen?: number[]
  rulesId?: string
  /**
   * Hidden-joker games: the cut card stays face down until you have made your first
   * pure sequence. Until then no card is wild (printed jokers still are), and the
   * advice aims at that first pure sequence.
   */
  jokerHidden?: boolean
}

export interface DiscardOption {
  card: number
  /** Points if the hand ended right after this discard. */
  points: number
  /** Expected points after your next draw (closed deck, best discard). */
  nextDraw: number
  /** Closed-deck cards that would lower your points next turn. */
  outs: number
  /** Closed-deck cards that would give you a pure sequence next turn (0 if you have one). */
  pureOuts: number
  canDeclare: boolean
  arrangement: Arrangement
}

export interface PickAdvice {
  take: 'open' | 'closed'
  /** Best points if you take the open card (and throw the best card). */
  openPoints: number
  /** Expected best points if you draw blind from the closed deck. */
  closedPoints: number
  /** What you'd throw after taking the open card. */
  discardIfOpen: number | null
  openIsJoker: boolean
  /**
   * Set while you have no pure sequence: the chance of holding one within two turns
   * if you take the open card, and if you draw blind.
   */
  pureChance: { open: number; closed: number; openCompletes: boolean } | null
}

export type PointsRule = 'melded' | 'need-pure' | 'need-sequence'

export interface RummyAdvice {
  mode: 'pick' | 'discard' | 'hold'
  wildRank: number | null
  /** Your hand as it stands (after the best discard, in discard mode). */
  current: Arrangement
  /**
   * The grouping to show. Same as current when the sequence rule is met; otherwise
   * the tidiest grouping (sets included), while points still follow `rule`.
   */
  grouping: Arrangement
  /** Which scoring rule the points follow. */
  rule: PointsRule
  pick: PickAdvice | null
  /** Ranked best first (discard mode). */
  discards: DiscardOption[]
  /** Unseen cards left in the closed deck, as the solver sees it. */
  unseen: number
  jokerHidden: boolean
  /** Joker is hidden and you now hold a pure sequence: time to see it. */
  revealReady: boolean
}

export function rulesById(id?: string): RummyRules {
  return RUMMY_VARIANTS.find((r) => r.id === id) ?? INDIAN_13
}

/** Copies of each card type that could still be in the closed deck. */
export function unseenCounts(req: RummyRequest, rules: RummyRules): Int16Array {
  const left = new Int16Array(CARD_TYPES)
  for (let c = 0; c < 52; c++) left[c] = rules.decks
  left[JOKER] = rules.printedJokers
  const known = [...req.hand, ...(req.open !== null ? [req.open] : []), ...(req.cut !== null ? [req.cut] : []), ...(req.seen ?? [])]
  for (const c of known) left[c] = Math.max(0, left[c] - 1)
  return left
}

type Cache = Map<string, Arrangement>

function keyOf(cards: readonly number[]): string {
  return [...cards].sort((a, b) => a - b).join(',')
}

function solveCached(cache: Cache, cards: number[], ctx: SolveContext, freeDiscard: boolean): Arrangement {
  const k = (freeDiscard ? 'f' : 'n') + keyOf(cards)
  let hit = cache.get(k)
  if (!hit) {
    hit = solveHand(cards, ctx, freeDiscard)
    cache.set(k, hit)
  }
  return hit
}

/**
 * Could card x join a meld with this hand? If not, drawing it only ever lets you
 * swap it for a costlier loose card, which needs no search.
 */
function connects(x: number, hand: readonly number[], ctx: SolveContext): boolean {
  if (isJokerCard(x, ctx.wildRank)) return true
  let flex = 0
  for (const c of hand) if (isJokerCard(c, ctx.wildRank)) flex++
  const reach = 2 + flex
  const xr = cardRank(x)
  const xs = cardSuit(x)
  for (const c of hand) {
    if (isJokerCard(c, ctx.wildRank)) continue
    if (cardRank(c) === xr) return true
    if (cardSuit(c) !== xs) continue
    for (const p of positionsOf(cardRank(c)))
      for (const q of positionsOf(xr)) if (Math.abs(p - q) <= reach) return true
  }
  return false
}

/** Expected best points after one blind draw from the closed deck. */
function drawOutlook(cache: Cache, hand: number[], base: Arrangement, left: Int16Array, ctx: SolveContext) {
  const basePoints = base.canDeclare ? 0 : base.points
  let maxLoose = 0
  for (const c of base.deadwood) maxLoose = Math.max(maxLoose, valueOf(c, ctx))
  let total = 0
  let weight = 0
  let outs = 0
  for (let c = 0; c < CARD_TYPES; c++) {
    const n = left[c]
    if (n <= 0) continue
    let pts: number
    if (base.canDeclare) {
      pts = 0
    } else if (!connects(c, hand, ctx)) {
      const raw = base.rawPoints - Math.max(0, maxLoose - valueOf(c, ctx))
      pts = Math.min(raw, ctx.rules.maxPoints)
    } else {
      const res = solveCached(cache, [...hand, c], ctx, true)
      pts = res.canDeclare ? 0 : res.points
    }
    total += pts * n
    weight += n
    if (pts < basePoints) outs += n
  }
  return { expected: weight > 0 ? total / weight : basePoints, outs }
}

/** How many discard options get the full next-draw lookahead. */
const LOOKAHEAD_OPTIONS = 6

function ruleOf(a: Arrangement, rules: RummyRules): PointsRule {
  if (a.pureSequences >= rules.minPureSequences && a.sequences >= rules.minSequences) return 'melded'
  return a.pureSequences >= rules.minPureSequences && a.pureSequences > 0 ? 'need-sequence' : 'need-pure'
}

function grouped(current: Arrangement, ctx: SolveContext): { grouping: Arrangement; rule: PointsRule } {
  const rule = ruleOf(current, ctx.rules)
  if (rule === 'melded') return { grouping: current, rule }
  // Show the tidiest grouping anyway, so sets and part-built runs are visible.
  const cards = [
    ...current.melds.flatMap((m) => m.cards),
    ...current.deadwood,
    ...current.spareJokers
  ]
  const relaxed: SolveContext = { ...ctx, rules: { ...ctx.rules, minPureSequences: 0, minSequences: 0 } }
  const g = solveHand(cards, relaxed, false)
  return { grouping: { ...g, discard: current.discard, points: current.points, rawPoints: current.rawPoints, canDeclare: false }, rule }
}

// ---------------------------------------------------------------- first pure sequence

/** Does this multiset hold a pure sequence (3+ in a row, one suit, no stand-ins)? */
export function hasPureSequence(counts: Int8Array): boolean {
  for (let suit = 0; suit < 4; suit++) {
    let run = 0
    for (let p = 0; p <= 13; p++) {
      if (counts[makeCard(posToRank(p), suit)] > 0) {
        if (++run >= 3) return true
      } else run = 0
    }
  }
  return false
}

/** Closed-deck cards that would complete a pure sequence for this hand. */
function pureOutsOf(counts: Int8Array, left: Int16Array): number {
  let outs = 0
  for (let c = 0; c < 52; c++) {
    if (left[c] <= 0) continue
    counts[c]++
    if (hasPureSequence(counts)) outs += left[c]
    counts[c]--
  }
  return outs
}

/** Best pure outs after throwing one card from a hand holding one too many. */
function bestPureOutsAfterThrow(counts: Int8Array, left: Int16Array): number {
  let best = 0
  for (let d = 0; d < CARD_TYPES; d++) {
    if (counts[d] === 0) continue
    counts[d]--
    best = Math.max(best, pureOutsOf(counts, left))
    counts[d]++
  }
  return best
}

export function adviseRummy(req: RummyRequest): RummyAdvice {
  const rules = rulesById(req.rulesId)
  const jokerHidden = req.jokerHidden === true && req.cut === null
  const ctx: SolveContext = { rules, wildRank: jokerHidden ? null : rules.wildRankFromCut(req.cut) }
  const cache: Cache = new Map()
  const left = unseenCounts(req, rules)
  let unseen = 0
  for (const n of left) unseen += n
  const hand = req.hand
  const finish = (a: Omit<RummyAdvice, 'jokerHidden' | 'revealReady' | 'grouping' | 'rule'>): RummyAdvice => {
    const g = grouped(a.current, ctx)
    return { ...a, ...g, jokerHidden, revealReady: jokerHidden && a.current.pureSequences > 0 }
  }

  if (hand.length === rules.handSize + 1) {
    const options: DiscardOption[] = []
    const tried = new Set<number>()
    for (const d of hand) {
      if (tried.has(d)) continue
      tried.add(d)
      const rest = [...hand]
      rest.splice(rest.indexOf(d), 1)
      const arrangement = solveCached(cache, rest, ctx, false)
      const pts = arrangement.canDeclare ? 0 : arrangement.points
      options.push({ card: d, points: pts, nextDraw: pts, outs: 0, pureOuts: 0, canDeclare: arrangement.canDeclare, arrangement })
    }
    const jokerLast = (a: DiscardOption, b: DiscardOption) =>
      (isJokerCard(a.card, ctx.wildRank) ? 1 : 0) - (isJokerCard(b.card, ctx.wildRank) ? 1 : 0)

    // No pure sequence whichever card goes: every card counts, the 80 cap flattens the
    // points, and nothing can be declared, so play for the first pure sequence.
    const chasingPure = options.every((o) => o.arrangement.pureSequences === 0)
    if (chasingPure) {
      for (const o of options) {
        const counts = toCounts(hand)
        counts[o.card]--
        o.pureOuts = pureOutsOf(counts, left)
      }
      options.sort(
        (a, b) =>
          b.pureOuts - a.pureOuts ||
          a.arrangement.rawPoints - b.arrangement.rawPoints ||
          jokerLast(a, b)
      )
    } else {
      options.sort(
        (a, b) =>
          Number(b.canDeclare) - Number(a.canDeclare) ||
          Number(b.arrangement.pureSequences > 0) - Number(a.arrangement.pureSequences > 0) ||
          a.points - b.points ||
          a.arrangement.rawPoints - b.arrangement.rawPoints ||
          jokerLast(a, b)
      )
    }
    // Look one draw ahead for the most promising throws.
    const deep = options.slice(0, LOOKAHEAD_OPTIONS)
    for (const o of deep) {
      if (o.canDeclare) continue
      const rest = [...hand]
      rest.splice(rest.indexOf(o.card), 1)
      const look = drawOutlook(cache, rest, o.arrangement, left, ctx)
      o.nextDraw = look.expected
      o.outs = look.outs
    }
    if (!chasingPure) {
      deep.sort(
        (a, b) =>
          Number(b.canDeclare) - Number(a.canDeclare) ||
          Number(b.arrangement.pureSequences > 0) - Number(a.arrangement.pureSequences > 0) ||
          a.nextDraw - b.nextDraw ||
          a.points - b.points ||
          a.arrangement.rawPoints - b.arrangement.rawPoints ||
          b.outs - a.outs ||
          jokerLast(a, b)
      )
    }
    const ranked = [...deep, ...options.slice(LOOKAHEAD_OPTIONS)]
    return finish({ mode: 'discard', wildRank: ctx.wildRank, current: ranked[0].arrangement, pick: null, discards: ranked, unseen })
  }

  const current = solveCached(cache, hand, ctx, false)
  if (hand.length !== rules.handSize || req.open === null) {
    return finish({ mode: 'hold', wildRank: ctx.wildRank, current, pick: null, discards: [], unseen })
  }

  const withOpen = solveCached(cache, [...hand, req.open], ctx, true)
  const openPoints = withOpen.canDeclare ? 0 : withOpen.points
  const closed = drawOutlook(cache, hand, current, left, ctx)
  const openIsJoker = isJokerCard(req.open, ctx.wildRank)

  let pureChance: PickAdvice['pureChance'] = null
  let takeOpen: boolean
  if (current.pureSequences === 0) {
    // Chance of holding a pure sequence within two turns, either way.
    let weight = 0
    for (let c = 0; c < CARD_TYPES; c++) weight += Math.max(0, left[c])
    const counts = toCounts(hand)
    counts[req.open]++
    const openCompletes = hasPureSequence(counts)
    const openChance = openCompletes ? 1 : bestPureOutsAfterThrow(counts, left) / Math.max(1, weight - 1)
    counts[req.open]--
    let blind = 0
    for (let c = 0; c < CARD_TYPES; c++) {
      const n = left[c]
      if (n <= 0) continue
      counts[c]++
      if (hasPureSequence(counts)) blind += n
      else {
        left[c]--
        blind += n * (bestPureOutsAfterThrow(counts, left) / Math.max(1, weight - 1))
        left[c]++
      }
      counts[c]--
    }
    const blindChance = weight > 0 ? blind / weight : 0
    pureChance = { open: openChance, closed: blindChance, openCompletes }
    // Taking the open card shows the table what you're building: want a clear gain.
    takeOpen = openIsJoker || openCompletes || openChance > blindChance + 0.02
  } else {
    // Only take it when it actually beats a blind draw (or it is a joker).
    takeOpen = openIsJoker || withOpen.canDeclare || (withOpen.discard !== req.open && openPoints < closed.expected)
  }
  return finish({
    mode: 'pick',
    wildRank: ctx.wildRank,
    current,
    pick: {
      take: takeOpen ? 'open' : 'closed',
      openPoints,
      closedPoints: closed.expected,
      discardIfOpen: withOpen.discard,
      openIsJoker,
      pureChance
    },
    discards: [],
    unseen
  })
}

/** Short human reason for the verdict box. */
export function describeMeld(m: Meld): string {
  const label = m.kind === 'pure' ? 'pure sequence' : m.kind === 'impure' ? 'sequence' : 'set'
  return `${label} ${m.cards.map((c, i) => (m.asJoker[i] ? `${rummyCardLabel(c)}*` : rummyCardLabel(c))).join(' ')}`
}
