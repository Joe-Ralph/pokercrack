// Card model: a card is an int 0..51. rank = card >> 2 (0='2' .. 12='A'), suit = card & 3.

export type Card = number

export const SUITS = ['s', 'h', 'd', 'c'] as const
export const SUIT_GLYPHS = ['♠', '♥', '♦', '♣'] as const
export const RANK_CHARS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const
export const RANK_NAMES = [
  'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace'
] as const
export const RANK_PLURALS = [
  'Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Sevens', 'Eights', 'Nines', 'Tens', 'Jacks', 'Queens', 'Kings', 'Aces'
] as const

export const cardRank = (c: Card): number => c >> 2
export const cardSuit = (c: Card): number => c & 3
export const makeCard = (rank: number, suit: number): Card => (rank << 2) | suit

export const cardLabel = (c: Card): string => `${RANK_CHARS[cardRank(c)]}${SUIT_GLYPHS[cardSuit(c)]}`

export const FULL_DECK: readonly Card[] = Array.from({ length: 52 }, (_, i) => i)
