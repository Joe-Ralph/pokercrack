<script lang="ts">
  import type { EquityResult } from '../lib/equity'
  import type { Decision } from '../lib/decision'
  import type { OutInfo } from '../lib/outs'
  import type { DrawInfo } from '../lib/draws'
  import { CAT_NAMES } from '../lib/evaluator'
  import CardTile from './CardTile.svelte'

  interface Props {
    equity: EquityResult | null
    decision: Decision | null
    handName: string | null
    draws: DrawInfo[]
    outs: OutInfo[] | null
    outsPending: boolean
    onouts: (card: number) => void
  }

  let { equity, decision, handName, draws, outs, outsPending, onouts }: Props = $props()

  const pctf = (x: number): string => `${(x * 100).toFixed(1)}%`

  const winOuts = $derived(outs?.filter((o) => o.cls === 'win') ?? [])
  const trapOuts = $derived(outs?.filter((o) => o.cls === 'trap') ?? [])

  const distRows = $derived(
    equity
      ? equity.catDist
          .map((p, cat) => ({ cat, p }))
          .filter((r) => r.p >= 0.005)
          .sort((a, b) => b.p - a.p)
          .slice(0, 5)
      : []
  )
</script>

{#if equity}
  <div class="analysis">
    <div class="stats">
      <div class="stat">
        <div class="k">Equity</div>
        <div class="v good">{pctf(equity.equity)}</div>
      </div>
      <div class="stat">
        <div class="k">Need</div>
        <div class="v">{decision && decision.required > 0 ? pctf(decision.required) : '—'}</div>
      </div>
      <div class="stat">
        <div class="k">EV call</div>
        <div class="v" class:good={decision?.ev != null && decision.ev > 0} class:bad={decision?.ev != null && decision.ev < 0}>
          {decision?.ev != null ? `${decision.ev >= 0 ? '+$' : '-$'}${Math.abs(decision.ev).toFixed(0)}` : '—'}
        </div>
      </div>
    </div>

    <div class="bar-wrap">
      <div class="equity-bar" role="img" aria-label="win {pctf(equity.win)}, tie {pctf(equity.tie)}, lose {pctf(equity.lose)}">
        <div class="eb-win" style="width: {equity.win * 100}%">{equity.win >= 0.12 ? pctf(equity.win) : ''}</div>
        <div class="eb-tie" style="width: {equity.tie * 100}%"></div>
        <div class="eb-lose" style="width: {equity.lose * 100}%">{equity.lose >= 0.12 ? pctf(equity.lose) : ''}</div>
      </div>
      <div class="bar-legend"><span class="lw">win</span><span class="ll">lose</span></div>
    </div>

    {#if handName}
      <div class="row">
        <span class="k">Now holding</span>
        <span class="hand-name">{handName}</span>
      </div>
    {/if}

    {#each draws as d (d.name)}
      <div class="row">
        <span class="k">Draw</span>
        <span class="hand-name">{d.name} · {d.outs} outs</span>
      </div>
    {/each}

    {#if outsPending}
      <div class="row"><span class="k">Next card</span><span class="k">computing card-by-card sweep…</span></div>
    {:else if outs && outs.length > 0}
      <div class="outs-block">
        <div class="outs-head">
          <span class="k">Next card</span>
          <span class="legend">
            <i class="sq win"></i>{winOuts.length} put you ahead
            <i class="sq trap"></i>{trapOuts.length} improve, still behind
          </span>
        </div>
        <div class="outrow">
          {#each outs.slice(0, 24) as o (o.card)}
            <div class="out">
              <CardTile
                card={o.card}
                size="sm"
                ring={o.cls === 'win' ? 'win' : o.cls === 'trap' ? 'trap' : null}
                dim={o.cls === 'blank'}
                onclick={() => onouts(o.card)}
                label="preview next card"
              />
              <span class="oeq" class:win={o.cls === 'win'} class:trap={o.cls === 'trap'}>{Math.round(o.equityAfter * 100)}</span>
            </div>
          {/each}
        </div>
        <div class="k tap-hint">tap a card to preview that runout</div>
      </div>
    {/if}

    {#if distRows.length > 1}
      <div class="dist">
        <span class="k">You finish with</span>
        {#each distRows as r (r.cat)}
          <div class="dist-row">
            <span class="dist-name">{CAT_NAMES[r.cat]}</span>
            <div class="dist-bar"><i style="width: {Math.min(100, r.p * 100)}%"></i></div>
            <span class="dist-pct">{pctf(r.p)}</span>
          </div>
        {/each}
      </div>
    {/if}
  </div>
{/if}

<style>
  .analysis {
    display: grid;
    gap: 12px;
  }
  .k {
    font-size: 10.5px;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .stats {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 8px;
  }
  .stat {
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: var(--r);
    padding: 8px 10px;
  }
  .stat .v {
    font-weight: 700;
    font-size: 20px;
    margin-top: 2px;
  }
  .v.good { color: var(--raise); }
  .v.bad { color: var(--fold); }

  .bar-wrap { display: grid; gap: 3px; }
  .equity-bar {
    display: flex;
    height: 24px;
    border: 1px solid var(--line-strong);
    border-radius: var(--r);
    overflow: hidden;
    font-size: 12px;
    font-weight: 700;
  }
  .equity-bar > div {
    display: flex;
    align-items: center;
    justify-content: center;
    transition: width 0.2s ease;
    overflow: hidden;
    white-space: nowrap;
  }
  .eb-win { background: var(--raise); color: #06130b; }
  .eb-tie { background: var(--faint); }
  .eb-lose { background: #3a2321; color: var(--fold); }
  .bar-legend { display: flex; justify-content: space-between; }
  .lw, .ll {
    font-size: 10px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .lw { color: var(--raise); }
  .ll { color: var(--fold); }

  .row {
    display: flex;
    align-items: baseline;
    gap: 12px;
  }
  .hand-name { font-size: 14.5px; font-weight: 700; }

  .outs-block { display: grid; gap: 7px; }
  .outs-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 10px;
    flex-wrap: wrap;
  }
  .legend {
    font-family: var(--sans);
    font-size: 11.5px;
    color: var(--muted);
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .sq { width: 8px; height: 8px; display: inline-block; margin-left: 8px; }
  .sq.win { background: var(--raise); }
  .sq.trap { background: var(--call); }
  .outrow {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    padding: 2px 2px 4px;
  }
  .out { display: grid; gap: 2px; justify-items: center; }
  .oeq { font-size: 10.5px; color: var(--faint); }
  .oeq.win { color: var(--raise); }
  .oeq.trap { color: var(--call); }
  .tap-hint { font-family: var(--sans); font-size: 11.5px; text-transform: none; letter-spacing: 0.02em; color: var(--faint); }

  .dist { display: grid; gap: 5px; }
  .dist-row {
    display: grid;
    grid-template-columns: 110px 1fr 44px;
    align-items: center;
    gap: 8px;
  }
  .dist-name { font-family: var(--sans); font-size: 12.5px; color: var(--text); }
  .dist-bar {
    height: 8px;
    background: var(--line);
    border-radius: var(--r);
    overflow: hidden;
  }
  .dist-bar i {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width 0.2s ease;
  }
  .dist-pct {
    font-size: 11.5px;
    color: var(--muted);
    text-align: right;
  }

  @media (prefers-reduced-motion: reduce) {
    .equity-bar > div, .dist-bar i { transition: none; }
  }
</style>
