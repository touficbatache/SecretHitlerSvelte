import { expect, test } from "@playwright/test"

import {
  type Companion,
  favouritesOf,
  type PlayerRecord,
  type Ranking,
  rankingOf,
  type Score,
  scoreText,
  winRate,
} from "./stats"

const score: (won: number, lost: number) => Score = (won, lost) => ({ won, lost })

function companion(name: string, together: Score, against: Score): Companion {
  // Against each other, one wins what the other loses
  const theirs: Score = score(together.won + against.lost, together.lost + against.won)
  return { id: `id-${name}`, name, theirs, together, against }
}

function record(liberal: Score, fascist: Score): PlayerRecord {
  return {
    liberal,
    fascist,
    hitler: score(0, 0),
    streak: 0,
    bestStreak: 0,
    electedAsHitler: 0,
    executedHitler: 0,
    timesExecuted: 0,
  }
}

test("a win rate is a whole number, and there is none without a game", () => {
  expect(winRate(score(2, 1))).toBe(67)
  expect(winRate(score(0, 3))).toBe(0)
  expect(winRate(score(0, 0))).toBeUndefined()
  expect(scoreText(score(1, 0))).toBe("1 win in 1 game")
  expect(scoreText(score(0, 2))).toBe("0 wins in 2 games")
})

test("the leaderboard ranks everyone with 5 games or more, the player included", () => {
  const { ranked, others }: Ranking = rankingOf(
    {
      record: record(score(3, 2), score(0, 0)),
      players: [
        companion("half", score(2, 2), score(1, 1)),
        companion("few", score(4, 0), score(0, 0)),
        companion("one", score(1, 0), score(0, 0)),
        companion("best", score(4, 1), score(0, 0)),
        companion("more", score(4, 1), score(1, 4)),
      ],
    },
    "me",
  )
  expect(ranked.map(({ name }) => name)).toEqual(["more", "best", "me", "half"])
  expect(ranked[2].id).toBeUndefined()
  expect(others.map(({ name }) => name)).toEqual(["few", "one"])
})

test("nobody is ranked alone", () => {
  const { ranked, others }: Ranking = rankingOf(
    {
      record: record(score(9, 0), score(0, 0)),
      players: [companion("few", score(1, 0), score(0, 0))],
    },
    "me",
  )
  expect(ranked).toEqual([])
  expect(others).toHaveLength(1)
})

test("the best teammate and the toughest opponent need 5 games of that kind", () => {
  const often: Companion = companion("often", score(2, 2), score(3, 3))
  const friend: Companion = companion("friend", score(5, 1), score(0, 0))
  const rival: Companion = companion("rival", score(0, 0), score(1, 4))
  expect(favouritesOf([often, friend, rival])).toEqual({
    mostPlayed: often,
    teammate: friend,
    opponent: rival,
  })
  expect(favouritesOf([companion("new", score(2, 2), score(2, 2))])).toMatchObject({
    teammate: undefined,
    opponent: undefined,
  })
  expect(favouritesOf([])).toEqual({
    mostPlayed: undefined,
    teammate: undefined,
    opponent: undefined,
  })
})
