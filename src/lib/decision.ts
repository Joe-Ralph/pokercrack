// Decision engine: turns equity + the bet you're facing into a blunt
// FOLD / CHECK / CALL / BET / RAISE. The bet is expressed as a fraction of the
// pot ("half-pot bet"), which is all pot odds need — dollars are optional and
// only unlock EV in $.

export type Street = 'preflop' | 'flop' | 'turn' | 'river'
export type Action = 'FOLD' | 'CHECK' | 'CALL' | 'BET' | 'RAISE'

export interface BetSize {
  label: string
  fraction: number
}

export const BET_SIZES: BetSize[] = [
  { label: 'NO BET', fraction: 0 },
  { label: '⅓ POT', fraction: 1 / 3 },
  { label: '½ POT', fraction: 1 / 2 },
  { label: '⅔ POT', fraction: 2 / 3 },
  { label: 'POT', fraction: 1 },
  { label: '2× POT', fraction: 2 }
]

export const betLabel = (fraction: number): string => {
  if (fraction === 0) return 'no bet to you'
  const named = BET_SIZES.find((b) => Math.abs(b.fraction - fraction) < 0.001)
  return named ? `${named.label.toLowerCase()} bet` : `${fraction.toFixed(2)}× pot bet`
}

// Equity needed to call a bet of f×pot
export const requiredEquity = (fraction: number): number =>
  fraction > 0 ? fraction / (1 + 2 * fraction) : 0

export interface DecisionInput {
  equity: number
  betFraction: number // bet facing you, as a fraction of the current pot; 0 = no bet
  pot: number // pot in $ before the bet; 0 = unknown (EV in $ omitted)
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
  ev: number | null // $ won on average by calling vs folding; null without a pot amount
}

const pct = (x: number): string => `${(x * 100).toFixed(x >= 0.1 ? 0 : 1)}%`

export function decide(input: DecisionInput): Decision {
  const { equity, betFraction: f, pot, opponents, street, rangeLabel } = input

  const required = requiredEquity(f)
  const ev = f > 0 && pot > 0 ? equity * (pot + 2 * f * pot) - f * pot : null

  // Heuristic raise bar: well above your fair share of the pot, and clear of the price.
  const fairShare = 1 / (opponents + 1)
  const raiseBar = Math.max(0.5, fairShare * 1.4)
  const strong = equity >= raiseBar && equity >= required + 0.1

  const assumption = `vs ${opponents} ${rangeLabel} hand${opponents > 1 ? 's' : ''} · ${street} · ${betLabel(f)}`

  if (f <= 0) {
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
