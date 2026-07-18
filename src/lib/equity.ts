// Equity engine. Exact enumeration when cheap (1 opponent, turn/river),
// Monte Carlo otherwise. Runs incrementally so a worker can stream progress.

import { type Card } from './cards'
import { evaluate } from './evaluator'
import { buildRange } from './ranges'

export interface EquityRequest {
  hero: [Card, Card]
  board: Card[] // 0, 3, 4 or 5 cards
  opponents: number // 1..8
  rangePercent: number // 100 = fully random opponents
  samples?: number
}

export interface EquityResult {
  equity: number // expected pot share, 0..1
  win: number
  tie: number
  lose: number
  samples: number
  exact: boolean
  catDist: number[] // fraction of runouts ending in each hand category (9 entries)
}

export const DEFAULT_SAMPLES = 80_000

const MAX_RANGE_TRIES = 200

export class EquityJob {
  readonly exact: boolean
  private readonly hero: [Card, Card]
  private readonly board: Card[]
  private readonly opponents: number
  private readonly deck: Card[]
  private readonly rangeCombos: [Card, Card][] | null
  private readonly used = new Int32Array(52)
  private stamp = 0

  private share = 0
  private wins = 0
  private ties = 0
  private losses = 0
  private n = 0
  private readonly catCounts = new Float64Array(9)
  private exactDone = false

  private readonly hand7 = new Int32Array(7)
  private readonly oppVals: number[]

  readonly targetSamples: number

  constructor(req: EquityRequest) {
    this.hero = req.hero
    this.board = [...req.board]
    this.opponents = req.opponents
    this.targetSamples = req.samples ?? DEFAULT_SAMPLES
    this.oppVals = new Array(req.opponents).fill(0)

    const known = new Set<Card>([...req.hero, ...req.board])
    this.deck = []
    for (let c = 0; c < 52; c++) if (!known.has(c)) this.deck.push(c)

    if (req.rangePercent < 100) {
      this.rangeCombos = buildRange(req.rangePercent).filter(
        ([a, b]) => !known.has(a) && !known.has(b)
      )
      if (this.rangeCombos.length === 0) this.rangeCombos = null
    } else {
      this.rangeCombos = null
    }

    this.exact = req.opponents === 1 && req.board.length >= 4
  }

  get done(): boolean {
    return this.exact ? this.exactDone : this.n >= this.targetSamples
  }

  step(iterations: number): void {
    if (this.exact) {
      if (!this.exactDone) {
        this.runExact()
        this.exactDone = true
      }
      return
    }
    const todo = Math.min(iterations, this.targetSamples - this.n)
    for (let i = 0; i < todo; i++) this.mcIteration()
  }

  result(): EquityResult {
    const n = Math.max(1, this.n)
    return {
      equity: this.share / n,
      win: this.wins / n,
      tie: this.ties / n,
      lose: this.losses / n,
      samples: this.n,
      exact: this.exact,
      catDist: Array.from(this.catCounts, (c) => c / n)
    }
  }

  private tally(heroVal: number, bestOpp: number, tiedOpps: number): void {
    this.catCounts[heroVal >> 20]++
    if (heroVal > bestOpp) {
      this.wins++
      this.share += 1
    } else if (heroVal === bestOpp) {
      this.ties++
      this.share += 1 / (1 + tiedOpps)
    } else {
      this.losses++
    }
    this.n++
  }

  private evalWithBoard(a: Card, b: Card, board: ArrayLike<Card>, boardLen: number): number {
    const h = this.hand7
    h[0] = a
    h[1] = b
    for (let i = 0; i < boardLen; i++) h[2 + i] = board[i]
    return evaluate(h.subarray(0, 2 + boardLen))
  }

  // Exact: 1 opponent, board has 4 or 5 cards.
  private runExact(): void {
    const board5 = new Int32Array(5)
    for (let i = 0; i < this.board.length; i++) board5[i] = this.board[i]

    const rivers: (Card | -1)[] = this.board.length === 5 ? [-1] : this.deck

    for (const river of rivers) {
      const boardLen = river === -1 ? 5 : (board5[4] = river, 5)
      const heroVal = this.evalWithBoard(this.hero[0], this.hero[1], board5, boardLen)

      if (this.rangeCombos) {
        for (const [a, b] of this.rangeCombos) {
          if (a === river || b === river) continue
          const oppVal = this.evalWithBoard(a, b, board5, boardLen)
          this.tally(heroVal, oppVal, 1)
        }
      } else {
        const d = this.deck
        for (let i = 0; i < d.length; i++) {
          if (d[i] === river) continue
          for (let j = i + 1; j < d.length; j++) {
            if (d[j] === river) continue
            const oppVal = this.evalWithBoard(d[i], d[j], board5, boardLen)
            this.tally(heroVal, oppVal, 1)
          }
        }
      }
    }
  }

  private randUnused(): Card {
    for (;;) {
      const c = (Math.random() * 52) | 0
      if (this.used[c] !== this.stamp) {
        this.used[c] = this.stamp
        return c
      }
    }
  }

  private mcIteration(): void {
    const stamp = ++this.stamp
    const used = this.used
    used[this.hero[0]] = stamp
    used[this.hero[1]] = stamp
    for (const c of this.board) used[c] = stamp

    // Deal opponents
    for (let o = 0; o < this.opponents; o++) {
      let dealt = false
      if (this.rangeCombos) {
        const combos = this.rangeCombos
        for (let t = 0; t < MAX_RANGE_TRIES; t++) {
          const [a, b] = combos[(Math.random() * combos.length) | 0]
          if (used[a] !== stamp && used[b] !== stamp) {
            used[a] = stamp
            used[b] = stamp
            this.oppVals[o] = (a << 8) | b // store cards packed for now
            dealt = true
            break
          }
        }
      }
      if (!dealt) {
        const a = this.randUnused()
        const b = this.randUnused()
        this.oppVals[o] = (a << 8) | b
      }
    }

    // Complete the board
    const fullBoard = new Array<Card>(5)
    for (let i = 0; i < this.board.length; i++) fullBoard[i] = this.board[i]
    for (let i = this.board.length; i < 5; i++) fullBoard[i] = this.randUnused()

    const heroVal = this.evalWithBoard(this.hero[0], this.hero[1], fullBoard, 5)

    let bestOpp = -1
    let tiedOpps = 0
    for (let o = 0; o < this.opponents; o++) {
      const packed = this.oppVals[o]
      const v = this.evalWithBoard(packed >> 8, packed & 0xff, fullBoard, 5)
      if (v > bestOpp) {
        bestOpp = v
        tiedOpps = 1
      } else if (v === bestOpp) {
        tiedOpps++
      }
    }

    this.tally(heroVal, bestOpp, tiedOpps)
  }
}

// Convenience: run a job to completion synchronously.
export function computeEquity(req: EquityRequest): EquityResult {
  const job = new EquityJob(req)
  while (!job.done) job.step(16_384)
  return job.result()
}
