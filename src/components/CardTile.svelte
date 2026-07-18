<script lang="ts">
  import { RANK_CHARS, SUIT_GLYPHS, cardRank, cardSuit, cardLabel } from '../lib/cards'

  interface Props {
    card?: number | null
    size?: 'sm' | 'md' | 'lg' | 'xl'
    selected?: boolean
    dim?: boolean
    ring?: 'win' | 'trap' | null
    onclick?: () => void
    label?: string
  }

  let { card = null, size = 'md', selected = false, dim = false, ring = null, onclick, label }: Props = $props()
</script>

<button
  class="tile {size} suit-{card !== null ? cardSuit(card) : 'none'}"
  class:selected
  class:dim
  class:empty={card === null}
  class:ring-win={ring === 'win'}
  class:ring-trap={ring === 'trap'}
  aria-label={label ?? (card !== null ? cardLabel(card) : 'empty card slot')}
  {onclick}
>
  {#if card !== null}
    <span class="rk">{RANK_CHARS[cardRank(card)]}</span>
    <span class="su">{SUIT_GLYPHS[cardSuit(card)]}</span>
  {/if}
</button>

<style>
  .tile {
    background: var(--tile-face);
    border: 1px solid var(--line-strong);
    border-radius: var(--r);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    line-height: 1;
    user-select: none;
    flex-shrink: 0;
  }
  .sm { width: 38px; height: 50px; font-size: 14px; }
  .sm .su { font-size: 11px; margin-top: 2px; }
  .md { width: 44px; height: 52px; font-size: 15px; }
  .md .su { font-size: 12px; margin-top: 2px; }
  .lg { width: 44px; height: 60px; font-size: 16px; }
  .lg .su { font-size: 13px; margin-top: 2px; }
  .xl { width: 52px; height: 70px; font-size: 19px; }
  .xl .su { font-size: 15px; margin-top: 3px; }

  .suit-0 { color: var(--suit-0); }
  .suit-1 { color: var(--suit-1); }
  .suit-2 { color: var(--suit-2); }
  .suit-3 { color: var(--suit-3); }

  .empty {
    background: transparent;
    border: 1px dashed var(--line-strong);
  }
  .selected {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  .dim {
    opacity: 0.25;
    pointer-events: none;
  }
  .ring-win { border-color: var(--raise); box-shadow: 0 0 0 1.5px var(--raise); }
  .ring-trap { border-color: var(--call); box-shadow: 0 0 0 1.5px var(--call); }
</style>
