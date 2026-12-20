<script lang="ts">
  import CardTile from './CardTile.svelte'

  interface Props {
    word: string | null
    tone: 'idle' | 'take' | 'draw' | 'throw' | 'declare'
    card?: number | null
    reason: string
    assumption: string
    computing: boolean
  }

  let { word, tone, card = null, reason, assumption, computing }: Props = $props()
</script>

<div class="verdict {tone}">
  <span class="rec">▮ REC</span>
  <div class="word" class:idle-word={word === null}>{word ?? '——'}</div>
  {#if card !== null}
    <CardTile {card} size="lg" />
  {/if}
  <div class="body">
    <div class="why" class:muted={word === null}>{reason}</div>
    {#if assumption}
      <div class="assume">{assumption}{computing ? ' · solving…' : ''}</div>
    {/if}
  </div>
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
    flex-wrap: wrap;
    gap: 10px 14px;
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
    font-size: 26px;
    letter-spacing: 0.08em;
    flex-shrink: 0;
    line-height: 1.05;
  }
  .idle-word { color: var(--faint); }
  .body {
    display: grid;
    gap: 5px;
    min-width: 0;
    flex: 1 1 220px;
  }
  .why {
    font-family: var(--sans);
    font-size: 14px;
    line-height: 1.5;
  }
  .muted { color: var(--muted); }
  .assume {
    font-size: 10.5px;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--muted);
  }

  .take, .declare { border-color: var(--raise); background: rgba(74, 222, 128, 0.06); }
  .take .word, .take .rec, .declare .word, .declare .rec { color: var(--raise); }
  .draw { border-color: var(--call); background: rgba(245, 166, 35, 0.06); }
  .draw .word, .draw .rec { color: var(--call); }
  .throw { border-color: var(--accent); background: rgba(79, 216, 235, 0.05); }
  .throw .word, .throw .rec { color: var(--accent); }
</style>
