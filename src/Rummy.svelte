<script lang="ts">
  import { INDIAN_13, JOKER, isJokerCard, rummyCardLabel, type RummyAdvice } from './lib/rummy'
  import { RANK_CHARS, cardRank, cardSuit } from './lib/cards'
  import { adviseAsync } from './lib/rummyClient'
  import CardTile from './components/CardTile.svelte'
  import Picker from './components/Picker.svelte'
  import RummyVerdict from './components/RummyVerdict.svelte'
  import RummyAnalysis from './components/RummyAnalysis.svelte'

  // The rules are pluggable in lib/rummy.ts; this page uses the 13-card Indian game.
  const rules = INDIAN_13
  const N = rules.handSize

  type Slot = 'cut' | 'open' | 'picked' | number

  let hand = $state<(number | null)[]>(Array(N).fill(null))
  let picked = $state<number | null>(null)
  let open = $state<number | null>(null)
  let cut = $state<number | null>(null)
  /** Cards known to be out of the closed deck (your throws, open cards you passed on). */
  let seen = $state<number[]>([])
  let active = $state<Slot>('cut')

  // House rule: the cut card stays face down until you have made a pure sequence.
  const HIDDEN_KEY = 'pokercrack.rummy.hiddenJoker'
  let hiddenRule = $state(typeof localStorage !== 'undefined' && localStorage.getItem(HIDDEN_KEY) === '1')
  const jokerHidden = $derived(hiddenRule && cut === null)
  function toggleHidden() {
    hiddenRule = !hiddenRule
    try {
      localStorage.setItem(HIDDEN_KEY, hiddenRule ? '1' : '0')
    } catch {
      // Private mode: the setting lasts for this visit.
    }
    if (active === 'cut' && hiddenRule) active = nextEmpty()
  }

  let advice = $state<RummyAdvice | null>(null)
  let computing = $state(false)

  const handCards = $derived(hand.filter((c): c is number => c !== null))
  const handFull = $derived(handCards.length === N)
  const wildRank = $derived(jokerHidden ? null : rules.wildRankFromCut(cut))

  const markFor = (c: number): string | undefined =>
    c !== JOKER && isJokerCard(c, wildRank) ? 'W' : undefined

  // A card is used up once every copy in the shoe is accounted for.
  const used = $derived.by(() => {
    const counts = new Map<number, number>()
    for (const c of [...handCards, picked, open, cut, ...seen]) {
      if (c === null) continue
      counts.set(c, (counts.get(c) ?? 0) + 1)
    }
    const out = new Set<number>()
    for (const [c, n] of counts) if (n >= (c === JOKER ? rules.printedJokers : rules.decks)) out.add(c)
    return out
  })

  const SUIT_ORDER = [0, 1, 3, 2] // ♠ ♥ ♣ ♦ alternates colours
  const sortKey = (c: number): number => (c === JOKER ? 999 : SUIT_ORDER[cardSuit(c)] * 20 + cardRank(c))
  const sortHand = (cards: (number | null)[]): (number | null)[] => {
    const real = cards.filter((c): c is number => c !== null).sort((a, b) => sortKey(a) - sortKey(b))
    return [...real, ...Array(N - real.length).fill(null)]
  }

  function nextEmpty(): Slot {
    if (cut === null && !hiddenRule) return 'cut'
    const i = hand.findIndex((c) => c === null)
    if (i !== -1) return i
    if (picked === null && open === null) return 'open'
    if (picked === null) return 'picked'
    return 'open'
  }

  function pick(card: number) {
    if (used.has(card)) return
    if (active === 'cut') cut = card
    else if (active === 'open') open = card
    else if (active === 'picked') picked = card
    else {
      const next = [...hand]
      next[active] = card
      hand = sortHand(next)
    }
    active = nextEmpty()
  }

  function valueAt(slot: Slot): number | null {
    return slot === 'cut' ? cut : slot === 'open' ? open : slot === 'picked' ? picked : hand[slot]
  }

  function tapSlot(slot: Slot) {
    const value = valueAt(slot)
    if (value !== null && slot === active) {
      if (slot === 'cut') cut = null
      else if (slot === 'open') open = null
      else if (slot === 'picked') picked = null
      else {
        const next = [...hand]
        next[slot] = null
        hand = sortHand(next)
      }
      active = nextEmpty()
      return
    }
    active = slot
  }

  function takeOpen() {
    if (open === null) return
    picked = open
    open = null
    active = nextEmpty()
  }

  function drewBlind() {
    // The open card you passed on is buried: it won't come out of the closed deck.
    if (open !== null) seen = [...seen, open]
    open = null
    picked = null
    active = 'picked'
  }

  function throwCard(card: number) {
    const all = [...handCards, ...(picked !== null ? [picked] : [])]
    const i = all.indexOf(card)
    if (i === -1) return
    all.splice(i, 1)
    hand = sortHand(all)
    picked = null
    seen = [...seen, card]
    open = null
    active = 'open'
  }

  function newHand() {
    hand = Array(N).fill(null)
    picked = null
    open = null
    cut = null
    seen = []
    advice = null
    active = 'cut'
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  $effect(() => {
    const req = {
      hand: [...handCards, ...(picked !== null ? [picked] : [])],
      open,
      cut,
      seen: [...seen],
      rulesId: rules.id,
      jokerHidden: hiddenRule
    }
    clearTimeout(timer)
    if (!handFull) {
      advice = null
      computing = false
      return
    }
    computing = true
    timer = setTimeout(() => {
      adviseAsync(req, (a) => {
        advice = a
        computing = false
      })
    }, 150)
    return () => clearTimeout(timer)
  })

  const lbl = (c: number | null) => (c === null ? '' : rummyCardLabel(c))

  const view = $derived.by(() => {
    if (!handFull) {
      return {
        word: null,
        tone: 'idle' as const,
        card: null,
        reason:
          cut === null && handCards.length === 0 && !hiddenRule
            ? 'Set the cut card (wild joker), then your 13 cards. Joker face down? Tap HIDDEN.'
            : `Enter your hand: ${handCards.length}/${N} cards`
      }
    }
    if (!advice) return { word: null, tone: 'idle' as const, card: null, reason: 'Solving…' }
    const a = advice
    if (a.mode === 'discard') {
      const best = a.discards[0]
      if (best.canDeclare) {
        const g = best.arrangement
        return {
          word: 'DECLARE',
          tone: 'declare' as const,
          card: best.card,
          reason: `Throw the ${lbl(best.card)} and show: ${g.pureSequences} pure, ${g.sequences - g.pureSequences} other sequence${g.sequences - g.pureSequences === 1 ? '' : 's'}, ${g.melds.length - g.sequences} set${g.melds.length - g.sequences === 1 ? '' : 's'}.`
        }
      }
      if (best.arrangement.pureSequences === 0 && best.pureOuts > 0) {
        return {
          word: 'THROW',
          tone: 'throw' as const,
          card: best.card,
          reason: `Throw the ${lbl(best.card)}: no pure sequence yet, and this keeps ${best.pureOuts} closed-deck cards that would make one.`
        }
      }
      const next = best.nextDraw < best.points ? ` After your next draw it averages ${best.nextDraw.toFixed(1)}; ${best.outs} closed-deck cards improve it.` : ''
      return {
        word: 'THROW',
        tone: 'throw' as const,
        card: best.card,
        reason: `Throw the ${lbl(best.card)}: you sit at ${best.points} points.${next}`
      }
    }
    if (a.mode === 'pick' && a.pick) {
      const p = a.pick
      const pc = p.pureChance
      const pct = (x: number) => `${Math.round(x * 100)}%`
      if (pc && !p.openIsJoker) {
        if (p.take === 'open') {
          const why = pc.openCompletes
            ? `The ${lbl(open)} makes your first pure sequence.`
            : `Taking the ${lbl(open)} gives a ${pct(pc.open)} chance of a pure sequence within two turns. A blind draw gives ${pct(pc.closed)}.`
          return { word: 'TAKE OPEN', tone: 'take' as const, card: open, reason: why }
        }
        return {
          word: 'DRAW',
          tone: 'draw' as const,
          card: null,
          reason: `Leave the ${lbl(open)}. A blind draw gives a ${pct(pc.closed)} chance of a pure sequence within two turns; the open card gives ${pct(pc.open)}.`
        }
      }
      if (p.take === 'open') {
        const why = p.openIsJoker
          ? `The ${lbl(open)} is a joker. Always take it.`
          : p.openPoints === 0
            ? `The ${lbl(open)} completes your hand: take it, throw the ${lbl(p.discardIfOpen)} and declare.`
            : `Taking the ${lbl(open)} gets you to ${p.openPoints} points (throw the ${lbl(p.discardIfOpen)}). A blind draw averages ${p.closedPoints.toFixed(1)}.`
        return { word: 'TAKE OPEN', tone: 'take' as const, card: open, reason: why }
      }
      return {
        word: 'DRAW',
        tone: 'draw' as const,
        card: null,
        reason: `Leave the ${lbl(open)}: it only reaches ${p.openPoints} points. A blind draw averages ${p.closedPoints.toFixed(1)} from ${a.current.points} now.`
      }
    }
    return {
      word: null,
      tone: 'idle' as const,
      card: null,
      reason: `You're at ${a.current.points} points. Enter the open card to see whether to take it, or tap DREW BLIND.`
    }
  })

  const revealNote = $derived(
    advice?.revealReady ? 'You have a pure sequence, so you can see the joker now. Tap the cut card to enter it. ' : ''
  )

  const assumption = $derived(
    handFull
      ? `13-card indian · ${rules.decks} decks · ${jokerHidden ? 'joker hidden' : wildRank === null ? 'no wild' : `wild ${RANK_CHARS[wildRank]}`}${advice ? ` · ${advice.unseen} unseen` : ''}`
      : ''
  )

  const SLOT_LABEL = (s: Slot): string =>
    s === 'cut' ? 'Cut card (sets the wild joker)' : s === 'open' ? 'Open card (top of pile)' : s === 'picked' ? 'Card you picked' : `Your card ${s + 1}`
  const activeLabel = $derived(`Pick: ${SLOT_LABEL(active)}`)
</script>

<main>
  <!-- Zone A: the table -->
  <section class="table">
    <div class="pot-line">
      <span>RUMMY<b>CRACK</b></span>
      <span class="street">{handCards.length}/{N}{picked !== null ? ' +1' : ''}{advice ? ` · ${advice.current.points} pts` : ''}</span>
    </div>
    <div class="specials">
      <div class="spec">
        <span class="sk">Cut · wild</span>
        {#if jokerHidden && active !== 'cut'}
          <button class="facedown" class:reveal={advice?.revealReady} onclick={() => tapSlot('cut')} aria-label="Hidden joker: tap to enter it">?</button>
        {:else}
          <CardTile card={cut} size="lg" selected={active === 'cut'} onclick={() => tapSlot('cut')} label={SLOT_LABEL('cut')} />
        {/if}
        <button class="mini" class:on={hiddenRule} onclick={toggleHidden} aria-pressed={hiddenRule}>HIDDEN</button>
      </div>
      <div class="spec">
        <span class="sk">Open</span>
        <CardTile card={open} size="lg" selected={active === 'open'} mark={open !== null ? markFor(open) : undefined} onclick={() => tapSlot('open')} label={SLOT_LABEL('open')} />
      </div>
      <div class="spec">
        <span class="sk">Picked</span>
        <CardTile card={picked} size="lg" selected={active === 'picked'} mark={picked !== null ? markFor(picked) : undefined} onclick={() => tapSlot('picked')} label={SLOT_LABEL('picked')} />
      </div>
    </div>
    <div class="hand">
      {#each hand as card, i (i)}
        <CardTile
          {card}
          size="md"
          selected={active === i}
          mark={card !== null ? markFor(card) : undefined}
          onclick={() => tapSlot(i)}
          label={SLOT_LABEL(i)}
        />
      {/each}
    </div>
  </section>

  <!-- Zone B: the answer -->
  <section class="answer">
    <RummyVerdict word={view.word} tone={view.tone} card={view.card} reason={revealNote + view.reason} {assumption} {computing} />
    {#if advice && handFull}
      <RummyAnalysis
        grouping={advice.grouping}
        rule={advice.rule}
        points={advice.mode === 'discard' ? advice.discards[0].points : advice.current.points}
        nextDraw={advice.mode === 'discard' ? advice.discards[0].nextDraw : advice.pick ? advice.pick.closedPoints : null}
        discards={advice.discards}
        {markFor}
      />
    {/if}
  </section>

  <!-- Zone C: the controls -->
  <section class="input">
    <div class="controls">
      {#if advice?.mode === 'pick'}
        <button class="chip" class:primary={advice.pick?.take === 'open'} onclick={takeOpen}>TAKE OPEN</button>
        <button class="chip" class:primary={advice.pick?.take === 'closed'} onclick={drewBlind}>DREW BLIND</button>
      {:else if advice?.mode === 'discard'}
        <button class="chip primary" onclick={() => throwCard(advice!.discards[0].card)}>
          THROW {lbl(advice.discards[0].card)}
        </button>
      {:else if handFull}
        <button class="chip" onclick={drewBlind}>DREW BLIND</button>
      {/if}
      {#if advice?.revealReady && active !== 'cut'}
        <button class="chip reveal" onclick={() => (active = 'cut')}>REVEAL JOKER</button>
      {/if}
      <span class="seen">{seen.length > 0 ? `${seen.length} out of play` : ''}</span>
      <button class="chip newhand" onclick={newHand}>NEW HAND</button>
    </div>
    <Picker {used} {activeLabel} onpick={pick} extra={JOKER} {markFor} />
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
    font-size: 11px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .pot-line b { color: var(--accent); font-weight: 700; }
  .street { color: var(--text); }
  .specials {
    display: flex;
    gap: 14px;
    justify-content: center;
  }
  .spec { display: grid; gap: 3px; justify-items: center; }
  .sk {
    font-size: 9.5px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .hand {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 5px;
  }
  .hand :global(.tile) { width: 100%; }

  .answer {
    flex: 1;
    padding: 14px 12px;
    display: grid;
    gap: 12px;
    align-content: start;
  }

  .input { background: var(--bg); }
  .controls {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px;
    border-top: 1px solid var(--line);
  }
  .chip {
    height: 40px;
    padding: 0 11px;
    border: 1px solid var(--line-strong);
    border-radius: var(--r);
    background: var(--surface);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
  }
  .chip.primary {
    border-color: var(--raise);
    color: var(--raise);
    background: var(--surface-2);
  }
  .chip.reveal { border-color: var(--call); color: var(--call); }
  .facedown {
    width: 46px;
    height: 62px;
    border: 1px solid var(--line-strong);
    border-radius: var(--r);
    background: repeating-linear-gradient(45deg, var(--surface-2) 0 6px, var(--surface) 6px 12px);
    color: var(--muted);
    font-size: 20px;
    font-weight: 700;
  }
  .facedown.reveal { border-color: var(--call); color: var(--call); box-shadow: 0 0 0 1.5px var(--call); }
  .mini {
    height: 20px;
    padding: 0 6px;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.1em;
    border: 1px solid var(--line-strong);
    border-radius: var(--r);
    color: var(--muted);
  }
  .mini.on { border-color: var(--call); color: var(--call); }
  .seen {
    font-size: 10px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--faint);
  }
  .newhand {
    margin-left: auto;
    border-color: var(--accent);
    background: var(--accent);
    color: var(--accent-ink);
  }
</style>
