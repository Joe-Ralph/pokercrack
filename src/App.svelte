<script lang="ts">
  import { evaluate, handName as nameHand } from './lib/evaluator'
  import { betLabel, decide, type Street } from './lib/decision'
  import { detectDraws } from './lib/draws'
  import { RANGE_PRESETS } from './lib/ranges'
  import type { EquityResult } from './lib/equity'
  import type { OutInfo } from './lib/outs'
  import { analyze } from './lib/workerClient'
  import CardTile from './components/CardTile.svelte'
  import Picker from './components/Picker.svelte'
  import Verdict from './components/Verdict.svelte'
  import Analysis from './components/Analysis.svelte'
  import Controls from './components/Controls.svelte'

  let hero = $state<(number | null)[]>([null, null])
  let board = $state<(number | null)[]>([null, null, null, null, null])
  let activeSlot = $state(0) // 0-1 hero, 2-6 board
  let opponents = $state(1)
  let rangePercent = $state(100)
  let betFraction = $state(0)
  let potBase = $state(0)
  let potMult = $state(1)

  const pot = $derived(Math.round(potBase * potMult))

  let equityRes = $state<EquityResult | null>(null)
  let computing = $state(false)
  let outs = $state<OutInfo[] | null>(null)
  let outsPending = $state(false)

  const heroReady = $derived(hero[0] !== null && hero[1] !== null)
  const boardCount = $derived(board.filter((c) => c !== null).length)
  const boardCards = $derived(board.filter((c): c is number => c !== null))
  const street = $derived<Street>(
    boardCount >= 5 ? 'river' : boardCount === 4 ? 'turn' : boardCount === 3 ? 'flop' : 'preflop'
  )
  const canAnalyze = $derived(heroReady && (boardCount === 0 || boardCount >= 3))
  const used = $derived(new Set([...hero, ...board].filter((c): c is number => c !== null)))
  const rangeLabel = $derived(
    (RANGE_PRESETS.find((p) => p.percent === rangePercent)?.label ?? 'random').toLowerCase()
  )

  const currentHandName = $derived(
    heroReady && boardCount >= 3
      ? nameHand(evaluate([hero[0]!, hero[1]!, ...boardCards]))
      : null
  )
  const draws = $derived(
    heroReady && (boardCount === 3 || boardCount === 4)
      ? detectDraws([hero[0]!, hero[1]!], boardCards)
      : []
  )

  const decision = $derived(
    equityRes && canAnalyze
      ? decide({
          equity: equityRes.equity,
          betFraction,
          pot,
          opponents,
          street,
          rangeLabel
        })
      : null
  )

  const hint = $derived(
    !heroReady
      ? 'Pick your two hole cards below'
      : boardCount > 0 && boardCount < 3
        ? 'Finish the flop — a flop is three cards'
        : 'Computing…'
  )

  const SLOT_LABELS = ['Your card 1', 'Your card 2', 'Flop 1', 'Flop 2', 'Flop 3', 'Turn', 'River']
  const activeLabel = $derived(`Pick: ${SLOT_LABELS[activeSlot]}`)

  const firstEmpty = (): number => {
    if (hero[0] === null) return 0
    if (hero[1] === null) return 1
    const b = board.findIndex((c) => c === null)
    return b === -1 ? 6 : 2 + b
  }

  function pick(card: number) {
    if (used.has(card)) return
    let slot = activeSlot
    // Board fills left to right — never leave gaps
    if (slot >= 2) {
      const fe = board.findIndex((c) => c === null)
      if (fe !== -1 && slot - 2 > fe) slot = 2 + fe
    }
    if (slot <= 1) hero[slot] = card
    else board[slot - 2] = card
    activeSlot = firstEmpty()
  }

  function tapSlot(slot: number) {
    const value = slot <= 1 ? hero[slot] : board[slot - 2]
    if (value !== null && slot === activeSlot) {
      // Second tap on the selected occupied slot clears it
      if (slot <= 1) {
        hero[slot] = null
      } else {
        for (let i = slot - 2; i < 5; i++) board[i] = null
      }
      activeSlot = firstEmpty()
      return
    }
    activeSlot = value !== null ? slot : firstEmpty()
  }

  function newHand() {
    hero = [null, null]
    board = [null, null, null, null, null]
    activeSlot = 0
    betFraction = 0
    potBase = 0
    potMult = 1
    equityRes = null
    outs = null
  }

  function previewOut(card: number) {
    const fe = board.findIndex((c) => c === null)
    if (fe !== -1) {
      board[fe] = card
      activeSlot = firstEmpty()
    }
  }

  let debounceTimer: ReturnType<typeof setTimeout> | undefined

  $effect(() => {
    // Register dependencies explicitly
    const h0 = hero[0]
    const h1 = hero[1]
    const b = [...boardCards]
    const opp = opponents
    const rp = rangePercent
    const ok = canAnalyze

    clearTimeout(debounceTimer)
    if (!ok || h0 === null || h1 === null) {
      equityRes = null
      outs = null
      computing = false
      outsPending = false
      return
    }

    computing = true
    const withOuts = b.length === 3 || b.length === 4
    outsPending = withOuts
    if (!withOuts) outs = null

    debounceTimer = setTimeout(() => {
      analyze(
        { hero: [h0, h1], board: b, opponents: opp, rangePercent: rp },
        withOuts,
        {
          onEquity: (result, done) => {
            equityRes = result
            if (done) computing = false
          },
          onOuts: (result) => {
            outs = result
            outsPending = false
          }
        }
      )
    }, 180)

    return () => clearTimeout(debounceTimer)
  })
</script>

<main>
  <!-- Zone A: the table -->
  <section class="table">
    <div class="pot-line">
      <span>POKER<b>CRACK</b></span>
      <span class="street">{street}{pot > 0 ? ` · pot $${pot}` : ''}{betFraction > 0 ? ` · ${betLabel(betFraction)}` : ''}</span>
    </div>
    <div class="board-row">
      {#each [2, 3, 4, 5, 6] as slot (slot)}
        <CardTile
          card={board[slot - 2]}
          size="lg"
          selected={activeSlot === slot}
          onclick={() => tapSlot(slot)}
          label={SLOT_LABELS[slot]}
        />
      {/each}
    </div>
    <div class="hole-row">
      {#each [0, 1] as slot (slot)}
        <CardTile
          card={hero[slot]}
          size="xl"
          selected={activeSlot === slot}
          onclick={() => tapSlot(slot)}
          label={SLOT_LABELS[slot]}
        />
      {/each}
    </div>
  </section>

  <!-- Zone B: the answer -->
  <section class="answer">
    <Verdict
      {decision}
      {computing}
      samples={equityRes?.samples ?? 0}
      exact={equityRes?.exact ?? false}
      {hint}
    />
    <Analysis
      equity={equityRes}
      {decision}
      handName={currentHandName}
      {draws}
      {outs}
      {outsPending}
      onouts={previewOut}
    />
  </section>

  <!-- Zone C: the controls -->
  <section class="input">
    <Controls
      {opponents}
      {rangePercent}
      {betFraction}
      {potBase}
      {potMult}
      onopponents={(n) => (opponents = n)}
      onrange={(p) => (rangePercent = p)}
      onbet={(f) => (betFraction = f)}
      onpotbase={(n) => (potBase = n)}
      onpotmult={(m) => (potMult = m)}
      onnewhand={newHand}
    />
    <Picker {used} {activeLabel} onpick={pick} />
  </section>
</main>

<style>
  main {
    width: 100%;
    max-width: 440px;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    border-left: 1px solid var(--line);
    border-right: 1px solid var(--line);
  }

  /* Desktop: two-pane instrument — input rig on the left, answer on the right */
  @media (min-width: 900px) {
    main {
      max-width: 1100px;
      display: grid;
      grid-template-columns: 460px 1fr;
      grid-template-rows: auto auto;
      grid-template-areas:
        'table answer'
        'input answer';
      align-content: start;
      column-gap: 28px;
      padding: 28px 24px;
      border: none;
    }
    .table {
      grid-area: table;
      border: 1px solid var(--line);
      border-radius: var(--r);
      padding: 18px 16px 20px;
    }
    .answer {
      grid-area: answer;
      padding: 0;
      min-width: 0;
    }
    .input {
      grid-area: input;
      border: 1px solid var(--line);
      border-top: none;
      border-radius: var(--r);
    }
  }

  .table {
    background-color: var(--surface);
    background-image: linear-gradient(#1a212c 1px, transparent 1px),
      linear-gradient(90deg, #1a212c 1px, transparent 1px);
    background-size: 22px 22px;
    border-bottom: 1px solid var(--line);
    padding: 12px 14px 14px;
    display: grid;
    gap: 10px;
  }
  .pot-line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: 10px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .pot-line b { color: var(--accent); font-weight: 700; }
  .street { color: var(--text); }
  .board-row {
    display: flex;
    gap: 6px;
    justify-content: center;
  }
  .hole-row {
    display: flex;
    gap: 8px;
    justify-content: center;
  }

  .answer {
    flex: 1;
    padding: 14px 12px;
    display: grid;
    gap: 12px;
    align-content: start;
  }

  .input {
    background: var(--bg);
  }
</style>
