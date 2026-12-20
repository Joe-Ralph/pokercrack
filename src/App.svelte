<script lang="ts">
  import Poker from './Poker.svelte'
  import Rummy from './Rummy.svelte'

  type Mode = 'poker' | 'rummy'
  const KEY = 'pokercrack.mode'

  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null
  let mode = $state<Mode>(saved === 'rummy' ? 'rummy' : 'poker')

  function setMode(m: Mode) {
    mode = m
    try {
      localStorage.setItem(KEY, m)
    } catch {
      // Private mode: the switch still works for this visit.
    }
  }
</script>

<div class="shell">
  <nav class="modebar" aria-label="game">
    <span class="tag">study &amp; practice</span>
    <div class="seg" role="tablist">
      <button role="tab" aria-selected={mode === 'poker'} class:on={mode === 'poker'} onclick={() => setMode('poker')}>
        POKER
      </button>
      <button role="tab" aria-selected={mode === 'rummy'} class:on={mode === 'rummy'} onclick={() => setMode('rummy')}>
        RUMMY
      </button>
    </div>
  </nav>
  {#if mode === 'poker'}
    <Poker />
  {:else}
    <Rummy />
  {/if}
</div>

<style>
  .shell {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .modebar {
    width: 100%;
    max-width: 440px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 12px;
    border-left: 1px solid var(--line);
    border-right: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    background: var(--bg);
  }
  .tag {
    font-size: 10px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--faint);
  }
  .seg {
    display: flex;
    border: 1px solid var(--line-strong);
    border-radius: var(--r);
    overflow: hidden;
  }
  .seg button {
    height: 30px;
    padding: 0 14px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--muted);
    background: var(--surface);
  }
  .seg button + button {
    border-left: 1px solid var(--line-strong);
  }
  .seg button.on {
    background: var(--accent);
    color: var(--accent-ink);
  }
  @media (min-width: 900px) {
    .modebar {
      max-width: 1100px;
      border: none;
      padding: 18px 24px 0;
      background: transparent;
    }
  }
</style>
