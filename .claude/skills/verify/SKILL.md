---
name: verify
description: Build, run and drive the PokerCrack PWA end-to-end in headless Chromium to verify changes at the real UI surface.
---

# Verifying PokerCrack

## Build & serve

```bash
npm run build                      # vite build + PWA generation, ~2s
npx vite preview --port 4173 &     # serves dist/
```

## Drive the UI (headless Chromium)

Playwright browsers are pre-installed at `/opt/pw-browsers/chromium` — never run
`playwright install`. `playwright-core` is a devDependency; run drive scripts from
the repo root so node resolves it.

```js
import { chromium } from 'playwright-core'
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' })
```

Useful selectors / flows:
- Pick a card: click suit tab `page.getByRole('tab', { name: '♠' })`, then
  `page.locator('.picker .grid button', { hasText: 'A' }).first().click()`
- Verdict text: `page.locator('.verdict').innerText()` — contains action word,
  reason, and the assumption line (`VS N ... · STREET · 80K SAMPLES` or `EXACT`)
- Analysis block: `.analysis` (stat tiles, outs in `.outrow .tile`, distribution)
- Money controls: `page.getByText('To call').click()` to target, then `+25` etc.
- Reset: `NEW HAND` button

Rummy mode:
- Switch: `page.getByRole('tab', { name: 'RUMMY' }).click()` (choice is kept in localStorage)
- Cards: suit tab, then `page.locator('.picker .grid button[aria-label="10♥"]')`; the printed
  joker is `button[aria-label="joker"]`. Entry order: cut card, 13 hand cards, open card.
- Verdict `.verdict` reads TAKE OPEN / DRAW / THROW / DECLARE; allow ~1-3s for the lookahead.
- `TAKE OPEN`, `DREW BLIND` and `THROW …` buttons move the hand to the next turn.

## Gotchas

- Used cards get class `dim` with `pointer-events: none` — asserting the class is
  the check; clicking them times out (that's the guard working).
- Wait ~3–6s after placing the flop for equity (streams, 80k samples) and the
  per-card outs sweep to finish.
- Turn/river vs 1 opponent uses exact enumeration — assumption line says `EXACT`.
- Full-page screenshots are the fast way to eyeball all zones at once.
