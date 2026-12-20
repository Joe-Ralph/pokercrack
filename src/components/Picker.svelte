<script lang="ts">
  import { SUIT_GLYPHS, makeCard } from '../lib/cards'
  import CardTile from './CardTile.svelte'

  interface Props {
    used: Set<number>
    activeLabel: string
    onpick: (card: number) => void
    /** Extra card shown in the grid's spare cell (rummy: the printed joker). */
    extra?: number | null
    /** Corner badge per card (rummy: 'W' on wild cards). */
    markFor?: (card: number) => string | undefined
  }

  let { used, activeLabel, onpick, extra = null, markFor }: Props = $props()
  let suit = $state(0)

  const ranks = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
</script>

<div class="picker">
  <div class="head">
    <span class="label">{activeLabel}</span>
    <div class="tabs" role="tablist" aria-label="suit">
      {#each SUIT_GLYPHS as glyph, s}
        <button
          role="tab"
          aria-selected={suit === s}
          class="tab suit-{s}"
          class:on={suit === s}
          onclick={() => (suit = s)}
        >
          {glyph}
        </button>
      {/each}
    </div>
  </div>
  <div class="grid">
    {#each ranks as r (r)}
      {@const card = makeCard(r, suit)}
      <CardTile {card} size="md" dim={used.has(card)} mark={markFor?.(card)} onclick={() => onpick(card)} />
    {/each}
    {#if extra !== null}
      <CardTile card={extra} size="md" dim={used.has(extra)} onclick={() => onpick(extra)} />
    {/if}
  </div>
</div>

<style>
  .picker {
    border-top: 1px solid var(--line);
    padding: 10px 12px calc(14px + env(safe-area-inset-bottom));
    background: var(--bg);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 8px;
  }
  .label {
    font-size: 11px;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tabs {
    display: flex;
    gap: 6px;
  }
  .tab {
    width: 44px;
    height: 36px;
    border: 1px solid var(--line-strong);
    border-radius: var(--r);
    background: var(--surface);
    font-size: 17px;
    display: grid;
    place-items: center;
  }
  .tab.on {
    border-color: var(--accent);
    background: var(--surface-2);
  }
  .suit-0 { color: var(--suit-0); }
  .suit-1 { color: var(--suit-1); }
  .suit-2 { color: var(--suit-2); }
  .suit-3 { color: var(--suit-3); }
  .grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 5px;
  }
  .grid :global(.tile) {
    width: 100%;
  }
</style>
