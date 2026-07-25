<script lang="ts">
  import { RANGE_PRESETS } from '../lib/ranges'

  interface Props {
    opponents: number
    rangePercent: number
    pot: number
    toCall: number
    onopponents: (n: number) => void
    onrange: (percent: number) => void
    onpot: (n: number) => void
    oncall: (n: number) => void
    onnewhand: () => void
  }

  let { opponents, rangePercent, pot, toCall, onopponents, onrange, onpot, oncall, onnewhand }: Props = $props()

  let moneyTarget = $state<'pot' | 'call'>('pot')

  const bump = (amount: number) => {
    if (moneyTarget === 'pot') onpot(Math.max(0, pot + amount))
    else oncall(Math.max(0, toCall + amount))
  }
  const double = () => {
    if (moneyTarget === 'pot') onpot(pot * 2)
    else oncall(toCall * 2)
  }
  const clear = () => {
    if (moneyTarget === 'pot') onpot(0)
    else oncall(0)
  }
</script>

<div class="controls">
  <div class="group">
    <span class="k">Opponents</span>
    <div class="chips">
      {#each [1, 2, 3, 4, 5, 6, 7, 8] as n (n)}
        <button class="chip" class:on={opponents === n} onclick={() => onopponents(n)}>{n}</button>
      {/each}
    </div>
  </div>

  <div class="group">
    <span class="k">They play</span>
    <div class="chips">
      {#each RANGE_PRESETS as preset (preset.percent)}
        <button class="chip wide" class:on={rangePercent === preset.percent} onclick={() => onrange(preset.percent)}>
          {preset.label}
        </button>
      {/each}
    </div>
  </div>

  <div class="group">
    <div class="money-heads">
      <button class="money" class:on={moneyTarget === 'pot'} onclick={() => (moneyTarget = 'pot')}>
        <span class="k">Pot</span><span class="mv">${pot}</span>
      </button>
      <button class="money" class:on={moneyTarget === 'call'} onclick={() => (moneyTarget = 'call')}>
        <span class="k">To call</span><span class="mv">${toCall}</span>
      </button>
      <button class="chip newhand" onclick={onnewhand}>NEW HAND</button>
    </div>
    <div class="chips">
      <button class="chip" onclick={() => bump(1)}>+1</button>
      <button class="chip" onclick={() => bump(5)}>+5</button>
      <button class="chip" onclick={() => bump(25)}>+25</button>
      <button class="chip" onclick={() => bump(100)}>+100</button>
      <button class="chip" onclick={double}>×2</button>
      <button class="chip" onclick={clear}>C</button>
    </div>
  </div>
</div>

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
  .chip {
    min-width: 38px;
    height: 38px;
    padding: 0 10px;
    border: 1px solid var(--line-strong);
    border-radius: var(--r);
    background: var(--surface);
    font-size: 12.5px;
    font-weight: 700;
    display: grid;
    place-items: center;
  }
  .chip.on {
    border-color: var(--accent);
    color: var(--accent);
    background: var(--surface-2);
  }
  .chip.wide { padding: 0 12px; }
  .newhand {
    margin-left: auto;
    border-color: var(--accent);
    background: var(--accent);
    color: var(--accent-ink);
    letter-spacing: 0.08em;
    font-size: 11px;
  }
  .money-heads {
    display: flex;
    gap: 6px;
    align-items: stretch;
  }
  .money {
    display: grid;
    gap: 1px;
    padding: 6px 12px;
    border: 1px solid var(--line-strong);
    border-radius: var(--r);
    background: var(--surface);
    text-align: left;
    min-width: 86px;
  }
  .money.on { border-color: var(--accent); }
  .money.on .k { color: var(--accent); }
  .mv { font-size: 15px; font-weight: 700; }
</style>
