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
    liberal: score(7, 4),
    fascist: score(5, 3),
    hitler: score(2, 1),
    streak: 3,
    bestStreak: 5,
    electedAsHitler: 1,
    executedHitler: 2,
    timesExecuted: 3,
  },
  players: [
    companion("seif", score(6, 1), score(2, 3)),
    companion("olivier", score(4, 2), score(2, 5)),
    companion("sambankman", score(3, 2), score(2, 3)),
    companion("loyloiloy", score(5, 4), score(3, 4)),
    companion("phishman", score(3, 1), score(3, 1)),
    companion("hugo", score(1, 2), score(2, 1)),
    companion("mika", score(2, 0), score(1, 0)),
    companion("jojo", score(1, 0), score(0, 0)),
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
