<script lang="ts">
  import { BET_SIZES } from '../lib/decision'
  import { RANGE_PRESETS } from '../lib/ranges'

  interface Props {
    opponents: number
    rangePercent: number
    betIndex: number
    pot: number
    onopponents: (n: number) => void
    onrange: (percent: number) => void
    onbet: (index: number) => void
    onpot: (n: number) => void
    onnewhand: () => void
  }

  let { opponents, rangePercent, betIndex, pot, onopponents, onrange, onbet, onpot, onnewhand }: Props = $props()

  let keypadOpen = $state(false)
  let draft = $state('')

  function openKeypad() {
    draft = pot > 0 ? String(pot) : ''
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
    onpot(draft === '' ? 0 : Number(draft))
    keypadOpen = false
  }
  function clearPot() {
    draft = ''
    onpot(0)
    keypadOpen = false
  }
</script>

<div class="controls">
  <div class="group">
    <span class="k">Bet facing you</span>
    <div class="chips">
      {#each BET_SIZES as size, i (size.label)}
        <button class="chip" class:on={betIndex === i} onclick={() => onbet(i)}>{size.label}</button>
      {/each}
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
      <button class="chip pot-btn" class:on={pot > 0} onclick={openKeypad}>
        <span class="pk">POT</span>{pot > 0 ? `$${pot}` : 'for $ EV'}
      </button>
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
    gap: 10px;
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
  .pot-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    margin-left: auto;
  }
  .pot-btn .pk {
    font-size: 8.5px;
    letter-spacing: 0.12em;
    color: var(--muted);
  }
  .pot-btn.on .pk { color: var(--accent); }
  .newhand {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--accent-ink);
    letter-spacing: 0.08em;
    font-size: 11px;
  }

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
