// Decision engine: turns equity + pot state into a blunt FOLD / CHECK / CALL / BET / RAISE.

export type Street = 'preflop' | 'flop' | 'turn' | 'river'
export type Action = 'FOLD' | 'CHECK' | 'CALL' | 'BET' | 'RAISE'

export interface DecisionInput {
  equity: number
  pot: number
  toCall: number
  opponents: number
  street: Street
  rangeLabel: string
}

export interface Decision {
  action: Action
  reason: string
  assumption: string
  confidence: number // 0..1
  required: number // equity needed to call
  ev: number // chips won on average by calling, relative to folding
}

const pct = (x: number): string => `${(x * 100).toFixed(x >= 0.1 ? 0 : 1)}%`

export function decide(input: DecisionInput): Decision {
  const { equity, pot, toCall, opponents, street, rangeLabel } = input

  const required = toCall > 0 ? toCall / (pot + toCall) : 0
  const ev = equity * (pot + toCall) - toCall

  // Heuristic raise bar: well above your fair share of the pot, and clear of the price.
  const fairShare = 1 / (opponents + 1)
  const raiseBar = Math.max(0.5, fairShare * 1.4)
  const strong = equity >= raiseBar && equity >= required + 0.1

  const assumption = `vs ${opponents} ${rangeLabel} hand${opponents > 1 ? 's' : ''} · ${street}`

  if (toCall <= 0) {
    if (strong) {
      return {
        action: 'BET',
        reason: `Your ${pct(equity)} equity is well above the ${pct(fairShare)} average share — bet for value.`,
        assumption,
        confidence: clamp(0.4 + (equity - raiseBar) * 2),
        required,
        ev
      }
    }
    return {
      action: 'CHECK',
      reason: `Free card. Your ${pct(equity)} equity doesn't justify building the pot.`,
      assumption,
      confidence: clamp(0.5 + (raiseBar - equity)),
      required,
      ev
    }
  }

  const margin = equity - required

  if (strong) {
    return {
      action: 'RAISE',
      reason: `Your ${pct(equity)} equity crushes the ${pct(required)} needed — raise for value.`,
      assumption,
      confidence: clamp(0.5 + (equity - raiseBar) * 2),
      required,
      ev
    }
  }

  if (margin >= 0.015) {
    return {
      action: 'CALL',
      reason: `You have ${pct(equity)} equity and need ${pct(required)} — calling is profitable.`,
      assumption,
      confidence: clamp(0.35 + margin * 3),
      required,
      ev
    }
  }

  if (margin >= -0.015) {
    return {
      action: 'CALL',
      reason: `Borderline: ${pct(equity)} equity vs ${pct(required)} needed — close to break-even either way.`,
      assumption,
      confidence: 0.2,
      required,
      ev
    }
  }

  return {
    action: 'FOLD',
    reason: `Only ${pct(equity)} equity against ${pct(required)} needed — this call burns money.`,
    assumption,
    confidence: clamp(0.4 + -margin * 3),
    required,
    ev
  }
}

const clamp = (x: number): number => Math.min(0.95, Math.max(0.15, x))
