# pokercrack

A study and practice instrument for card games. Switch between modes at the top.

- **Poker**: Texas Hold'em equity, outs and a call/fold/raise read.
- **Rummy**: 13-card Indian rummy (2 decks, printed jokers, cut/wild joker, 80-point cap).
  Enter the cut card, your 13 cards and the open card. It says whether to take the open
  card or draw blind, which card to throw, the best grouping into pure sequences,
  sequences and sets, and your points. The rules live in `src/lib/rummy.ts` as a
  `RummyRules` object, so other variants can be added.
  Tap **HIDDEN** under the cut card for games where the joker stays face down until
  you make your first pure sequence: until then nothing is wild (printed jokers still
  are) and the advice plays for that pure sequence. When you have one it asks you to
  reveal the joker.

```bash
npm install
npm run dev     # local dev server
npm test        # solver tests
npm run build   # production build + PWA
```
