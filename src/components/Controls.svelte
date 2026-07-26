<script lang="ts">
  import { BET_SIZES, betLabel, requiredEquity } from '../lib/decision'
  import { RANGE_PRESETS } from '../lib/ranges'

  interface Props {
    opponents: number
    rangePercent: number
    betFraction: number
    potBase: number
    potMult: number
    onopponents: (n: number) => void
    onrange: (percent: number) => void
    onbet: (fraction: number) => void
    onpotbase: (n: number) => void
    onpotmult: (m: number) => void
    onnewhand: () => void
  }

  let {
    opponents, rangePercent, betFraction, potBase, potMult,
    onopponents, onrange, onbet, onpotbase, onpotmult, onnewhand
  }: Props = $props()

  let keypadOpen = $state(false)
  let draft = $state('')

  const SNAPS = BET_SIZES.map((b) => b.fraction).concat([1.5])
  const pot = $derived(Math.round(potBase * potMult))

  function betSlide(e: Event) {
    let v = Number((e.currentTarget as HTMLInputElement).value)
    for (const s of SNAPS) {
      if (Math.abs(v - s) < 0.04) {
        v = s
        break
      }
    }
    onbet(v)
  }

  function openKeypad() {
    draft = potBase > 0 ? String(potBase) : ''
    keypadOpen = true
  }
  function key(k: string) {
    if (k === '⌫') {
      draft = draft.slice(0, -1)
    } else if (draft.length < 7) {
      const next = draft + k
      draft = String(Number(next)) // strips leading zeros
      if (draft === '0') draft = ''
    }
  }
  function done() {
    onpotbase(draft === '' ? 0 : Number(draft))
    onpotmult(1)
    keypadOpen = false
  }
  function clearPot() {
    draft = ''
    onpotbase(0)
    onpotmult(1)
    keypadOpen = false
  }
</script>

<div class="controls">
  <div class="group">
    <div class="head-row">
      <span class="k">Bet facing you</span>
      <span class="readout">
        {betFraction > 0 ? `${betLabel(betFraction).replace(' bet', '')} · need ${(requiredEquity(betFraction) * 100).toFixed(1)}%` : 'no bet'}
      </span>
    </div>
    <input
      class="slider"
      type="range"
      min="0"
      max="2"
      step="0.01"
      value={betFraction}
      aria-label="bet size as a fraction of the pot"
      oninput={betSlide}
    />
    <div class="chips">
      {#each BET_SIZES as size (size.label)}
        <button
          class="chip"
          class:on={Math.abs(betFraction - size.fraction) < 0.001}
          onclick={() => onbet(size.fraction)}
        >
          {size.label}
        </button>
      {/each}
    </div>
  </div>

  <div class="group">
    <div class="head-row">
      <span class="k">Pot (for $ EV)</span>
      {#if potBase > 0}
        <span class="readout">×{potMult.toFixed(2).replace(/\.?0+$/, '')} → ${pot}</span>
      {/if}
    </div>
    <div class="pot-row">
      <button class="chip pot-btn" class:on={potBase > 0} onclick={openKeypad}>
        {potBase > 0 ? `$${potBase}` : 'SET $'}
      </button>
      <input
        class="slider pot-slider"
        type="range"
        min="1"
        max="4"
        step="0.25"
        value={potMult}
        disabled={potBase === 0}
        aria-label="pot growth multiplier"
        oninput={(e) => onpotmult(Number((e.currentTarget as HTMLInputElement).value))}
      />
    </div>
  </div>

  <div class="group">
    <span class="k">Opponents</span>
    <div class="chips">
      {#each [1, 2, 3, 4, 5, 6, 7, 8] as n (n)}
        <button class="chip num" class:on={opponents === n} onclick={() => onopponents(n)}>{n}</button>
      {/each}
    </div>
  </div>

  <div class="group">
    <span class="k">They play</span>
    <div class="row">
      <div class="chips">
        {#each RANGE_PRESETS as preset (preset.percent)}
          <button class="chip" class:on={rangePercent === preset.percent} onclick={() => onrange(preset.percent)}>
            {preset.label}
          </button>
        {/each}
      </div>
      <button class="chip newhand" onclick={onnewhand}>NEW HAND</button>
    </div>
  </div>
</div>

{#if keypadOpen}
  <div
    class="scrim"
    role="button"
    tabindex="-1"
    aria-label="close keypad"
    onclick={done}
    onkeydown={(e) => e.key === 'Escape' && done()}
  ></div>
  <div class="keypad" role="dialog" aria-label="pot amount">
    <div class="kp-head">
      <span class="k">Pot size (before the bet)</span>
      <span class="kp-value">{draft === '' ? '—' : `$${draft}`}</span>
    </div>
    <div class="kp-grid">
      {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'] as k (k)}
        <button class="kp-key" onclick={() => key(k)}>{k}</button>
      {/each}
    </div>
    <div class="kp-actions">
      <button class="kp-key kp-clear" onclick={clearPot}>CLEAR</button>
      <button class="kp-key kp-done" onclick={done}>DONE</button>
    </div>
  </div>
{/if}

<style>
  .controls {
    display: grid;
    gap: 12px;
    padding: 12px;
    border-top: 1px solid var(--line);
  }
  .k {
    font-size: 9px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .group { display: grid; gap: 6px; }
  .head-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 10px;
  }
  .readout {
    font-size: 10.5px;
    font-weight: 700;
    color: var(--accent);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .chips { display: flex; gap: 6px; flex-wrap: wrap; }
  .row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
  .chip {
    min-width: 38px;
    height: 40px;
    padding: 0 11px;
    border: 1px solid var(--line-strong);
    border-radius: var(--r);
    background: var(--surface);
    font-size: 12px;
    font-weight: 700;
    display: grid;
    place-items: center;
  }
  .chip.num { min-width: 34px; padding: 0 8px; }
  .chip.on {
    border-color: var(--accent);
    color: var(--accent);
    background: var(--surface-2);
  }
  .newhand {
    margin-left: auto;
    border-color: var(--accent);
    background: var(--accent);
    color: var(--accent-ink);
    letter-spacing: 0.08em;
    font-size: 11px;
  }
  .pot-row {
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .pot-btn { min-width: 74px; }

  /* Instrument-style range input */
  .slider {
    appearance: none;
    -webkit-appearance: none;
    width: 100%;
    height: 28px;
    background: transparent;
    margin: 0;
    cursor: pointer;
  }
  .slider::-webkit-slider-runnable-track {
    height: 4px;
    background: linear-gradient(90deg, var(--line-strong), var(--line-strong));
    border-radius: 2px;
  }
  .slider::-moz-range-track {
    height: 4px;
    background: var(--line-strong);
    border-radius: 2px;
  }
  .slider::-webkit-slider-thumb {
    appearance: none;
    -webkit-appearance: none;
    width: 22px;
    height: 22px;
    margin-top: -9px;
    background: var(--bg);
    border: 2px solid var(--accent);
    border-radius: 3px;
  }
  .slider::-moz-range-thumb {
    width: 18px;
    height: 18px;
    background: var(--bg);
    border: 2px solid var(--accent);
    border-radius: 3px;
  }
  .slider:disabled {
    opacity: 0.3;
    cursor: default;
  }
  .slider:disabled::-webkit-slider-thumb { border-color: var(--faint); }
  .slider:disabled::-moz-range-thumb { border-color: var(--faint); }
  .pot-slider { flex: 1; }

  .scrim {
    position: fixed;
    inset: 0;
    background: rgba(8, 10, 13, 0.7);
    z-index: 40;
    border: none;
  }
  .keypad {
    position: fixed;
    left: 50%;
    transform: translateX(-50%);
    bottom: 0;
    width: min(440px, 100%);
    background: var(--surface);
    border: 1px solid var(--line-strong);
    border-bottom: none;
    border-radius: var(--r) var(--r) 0 0;
    padding: 14px 14px calc(16px + env(safe-area-inset-bottom));
    z-index: 50;
    display: grid;
    gap: 10px;
  }
  .kp-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .kp-value {
    font-size: 22px;
    font-weight: 700;
  }
  .kp-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 7px;
  }
  .kp-key {
    height: 52px;
    border: 1px solid var(--line-strong);
    border-radius: var(--r);
    background: var(--surface-2);
    font-size: 17px;
    font-weight: 700;
    display: grid;
    place-items: center;
  }
  .kp-actions {
    display: grid;
    grid-template-columns: 1fr 2fr;
    gap: 7px;
  }
  .kp-clear { color: var(--muted); font-size: 12px; letter-spacing: 0.08em; }
  .kp-done {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-ink);
    font-size: 13px;
    letter-spacing: 0.1em;
  }
</style>
