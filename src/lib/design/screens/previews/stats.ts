import type { Companion, PlayerRecord, Score, Stats } from "$lib/stats"

/** Made-up statistics, for the previews and the gallery. */

const score: (won: number, lost: number) => Score = (won, lost) => ({ won, lost })

function companion(name: string, together: Score, against: Score): Companion {
  return {
    id: name,
    name,
    theirs: score(together.won + against.lost, together.lost + against.won),
    together,
    against,
  }
}

const NOTHING: PlayerRecord = {
  liberal: score(0, 0),
  fascist: score(0, 0),
  hitler: score(0, 0),
  streak: 0,
  bestStreak: 0,
  electedAsHitler: 0,
  executedHitler: 0,
  timesExecuted: 0,
}

export const MANY_GAMES: Stats = {
  record: {
    liberal: score(12, 9),
    fascist: score(9, 6),
    hitler: score(4, 3),
    streak: 3,
    bestStreak: 5,
    electedAsHitler: 2,
    executedHitler: 2,
    timesExecuted: 4,
  },
  players: [
    companion("Emma", score(8, 6), score(7, 6)),
    companion("Jack", score(8, 3), score(5, 4)),
    companion("Lily", score(5, 4), score(3, 7)),
    companion("Noah", score(6, 4), score(5, 3)),
    companion("Mia", score(4, 3), score(4, 4)),
    companion("Ryan", score(3, 3), score(3, 2)),
    companion("Sophie", score(2, 1), score(1, 0)),
    companion("Leo", score(1, 0), score(0, 1)),
  ],
}

export const FIRST_GAMES: Stats = {
  record: {
    ...NOTHING,
    liberal: score(1, 1),
    fascist: score(1, 0),
    streak: 1,
    bestStreak: 1,
    executedHitler: 1,
  },
  players: [
    companion("seif", score(1, 1), score(1, 0)),
    companion("mika", score(1, 0), score(0, 0)),
  ],
}

export const NO_GAMES: Stats = { record: NOTHING, players: [] }

/** Of any other player. */
export const THEIR_RECORD: PlayerRecord = {
  liberal: score(11, 6),
  fascist: score(9, 5),
  hitler: score(4, 3),
  streak: 2,
  bestStreak: 6,
  electedAsHitler: 2,
  executedHitler: 3,
  timesExecuted: 5,
}
