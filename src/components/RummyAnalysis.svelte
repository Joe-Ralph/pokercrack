<script lang="ts">
  import type { Arrangement, DiscardOption, PointsRule } from '../lib/rummy'
  import CardTile from './CardTile.svelte'

  interface Props {
    grouping: Arrangement
    rule: PointsRule
    points: number
    nextDraw: number | null
    discards: DiscardOption[]
    markFor: (card: number) => string | undefined
  }

  let { grouping, rule, points, nextDraw, discards, markFor }: Props = $props()

  const LABEL = { pure: 'Pure seq', impure: 'Sequence', set: 'Set' } as const
  const ruleNote = $derived(
    rule === 'need-pure'
      ? 'No pure sequence yet, so every card counts.'
      : rule === 'need-sequence'
        ? 'One pure sequence. Sets and loose cards count until you have a second sequence.'
        : ''
  )
  const chasing = $derived(discards.length > 0 && discards[0].arrangement.pureSequences === 0)
  const melds = $derived(
    [...grouping.melds].sort((a, b) => ['pure', 'impure', 'set'].indexOf(a.kind) - ['pure', 'impure', 'set'].indexOf(b.kind))
  )
</script>

<div class="analysis">
  <div class="stats">
    <div class="stat">
      <div class="k">Points</div>
      <div class="v" class:good={points === 0}>{points}</div>
    </div>
    <div class="stat">
      <div class="k">Next draw</div>
      <div class="v">{nextDraw === null ? '—' : nextDraw.toFixed(1)}</div>
    </div>
    <div class="stat">
      <div class="k">Pure / seqs</div>
      <div class="v" class:good={grouping.pureSequences >= 1 && grouping.sequences >= 2}>
        {grouping.pureSequences}/{grouping.sequences}
      </div>
    </div>
  </div>

  {#if ruleNote}
    <div class="note">{ruleNote}</div>
  {/if}

  <div class="groups">
    <div class="k">Best grouping</div>
    {#each melds as m, i (i)}
      <div class="grow">
        <span class="glabel {m.kind}">{LABEL[m.kind]}</span>
        <div class="gtiles">
          {#each m.cards as card, j (j)}
            <CardTile {card} size="sm" ring={m.asJoker[j] ? 'trap' : null} mark={m.asJoker[j] ? '★' : markFor(card)} />
          {/each}
        </div>
      </div>
    {/each}
    {#if grouping.deadwood.length > 0}
      <div class="grow">
        <span class="glabel loose">Loose</span>
        <div class="gtiles">
          {#each grouping.deadwood as card, j (j)}
            <CardTile {card} size="sm" />
          {/each}
        </div>
      </div>
    {/if}
    {#if grouping.spareJokers.length > 0}
      <div class="grow">
        <span class="glabel joker">Spare ★</span>
        <div class="gtiles">
          {#each grouping.spareJokers as card, j (j)}
            <CardTile {card} size="sm" mark={markFor(card)} />
          {/each}
        </div>
      </div>
    {/if}
    {#if melds.length === 0 && grouping.deadwood.length === 0}
      <div class="note">Nothing grouped yet.</div>
    {/if}
  </div>

  {#if discards.length > 0}
    <div class="throws">
      <div class="k">Throw options <span class="sub">{chasing ? 'points now · after next draw · cards that make a pure seq' : 'points now · after next draw · good draws'}</span></div>
      {#each discards.slice(0, 5) as d, i (d.card)}
        <div class="trow" class:best={i === 0}>
          <CardTile card={d.card} size="sm" mark={markFor(d.card)} />
          <span class="tv">{d.canDeclare ? 'declare' : `${d.points} pts`}</span>
          <span class="tv">{d.canDeclare ? '' : i < 6 && d.nextDraw !== d.points ? `~${d.nextDraw.toFixed(1)}` : ''}</span>
          <span class="tv faint">{chasing ? `${d.pureOuts} → pure` : d.outs > 0 ? `${d.outs} cards` : ''}</span>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .analysis { display: grid; gap: 12px; }
  .k {
    font-size: 10.5px;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .sub { color: var(--faint); letter-spacing: 0.04em; margin-left: 6px; text-transform: none; font-family: var(--sans); }
  .stats { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
  .stat {
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: var(--r);
    padding: 8px 10px;
  }
  .stat .v { font-weight: 700; font-size: 20px; margin-top: 2px; }
  .v.good { color: var(--raise); }
  .note { font-family: var(--sans); font-size: 12.5px; color: var(--call); }

  .groups { display: grid; gap: 7px; }
  .grow { display: grid; grid-template-columns: 78px 1fr; align-items: center; gap: 8px; }
  .glabel {
    font-size: 10px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    font-weight: 700;
  }
  .glabel.pure { color: var(--raise); }
  .glabel.impure { color: var(--accent); }
  .glabel.set { color: var(--suit-2); }
  .glabel.loose { color: var(--fold); }
  .glabel.joker { color: var(--call); }
  .gtiles { display: flex; gap: 4px; flex-wrap: wrap; }

  .throws { display: grid; gap: 5px; }
  .trow {
    display: grid;
    grid-template-columns: 40px 64px 60px 1fr;
    align-items: center;
    gap: 8px;
    padding: 2px 4px;
    border: 1px solid transparent;
    border-radius: var(--r);
  }
  .trow.best { border-color: var(--line-strong); background: var(--surface-2); }
  .tv { font-size: 12.5px; }
  .faint { color: var(--faint); }
</style>
