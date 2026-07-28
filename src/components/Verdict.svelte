<script lang="ts">
  import type { Decision } from '../lib/decision'

  interface Props {
    decision: Decision | null
    computing: boolean
    samples: number
    exact: boolean
    hint: string
  }

  let { decision, computing, samples, exact, hint }: Props = $props()

  const tone = $derived(
    decision === null
      ? 'idle'
      : decision.action === 'FOLD'
        ? 'fold'
        : decision.action === 'RAISE' || decision.action === 'BET'
          ? 'raise'
          : 'call'
  )
</script>

<div class="verdict {tone}">
  <span class="rec">▮ REC</span>
  {#if decision}
    <div class="word">{decision.action}</div>
    <div class="body">
      <div class="why">{decision.reason}</div>
      <div class="conf"><i style="width: {Math.round(decision.confidence * 100)}%"></i></div>
      <div class="assume">
        {decision.assumption}
        {#if computing}
          · sampling {Math.round(samples / 1000)}k…
        {:else if exact}
          · exact
        {:else}
          · {Math.round(samples / 1000)}k samples
        {/if}
      </div>
    </div>
  {:else}
    <div class="word idle-word">——</div>
    <div class="body">
      <div class="why muted">{hint}</div>
    </div>
  {/if}
</div>

<style>
  .verdict {
    position: relative;
    border: 1px solid var(--line-strong);
    border-radius: var(--r);
    background: var(--surface);
    padding: 14px 16px 12px;
    display: flex;
    align-items: center;
    gap: 16px;
    min-height: 86px;
  }
  .rec {
    position: absolute;
    top: -8px;
    left: 10px;
    background: var(--bg);
    padding: 0 6px;
    font-size: 10px;
    letter-spacing: 0.12em;
    font-weight: 700;
    color: var(--muted);
  }
  .word {
    font-weight: 700;
    font-size: 30px;
    letter-spacing: 0.1em;
    flex-shrink: 0;
  }
  .idle-word { color: var(--faint); }
  .body {
    display: grid;
    gap: 5px;
    min-width: 0;
  }
  .why {
    font-family: var(--sans);
    font-size: 14px;
    line-height: 1.5;
  }
  .muted { color: var(--muted); }
  .conf {
    height: 4px;
    background: var(--line);
    max-width: 240px;
    overflow: hidden;
  }
  .conf i {
    display: block;
    height: 100%;
    background: currentColor;
    transition: width 0.2s ease;
  }
  .assume {
    font-size: 10.5px;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--muted);
  }

  .fold { border-color: var(--fold); background: rgba(255, 107, 96, 0.06); }
  .fold .word, .fold .rec, .fold .conf i { color: var(--fold); }
  .call { border-color: var(--call); background: rgba(245, 166, 35, 0.06); }
  .call .word, .call .rec, .call .conf i { color: var(--call); }
  .raise { border-color: var(--raise); background: rgba(74, 222, 128, 0.06); }
  .raise .word, .raise .rec, .raise .conf i { color: var(--raise); }

  @media (prefers-reduced-motion: reduce) {
    .conf i { transition: none; }
  }
</style>
