import { expect, test } from "@playwright/test"

import type { GameData, Policy } from "../game_data"
import type { GameSubStatus } from "../phase"

import { cardMoves, cardThatLeaves, failure } from "./card_moves"

const PRESIDENT: GameSubStatus = "legislativeSession_presidentDiscardingPolicy"
const CHANCELLOR: GameSubStatus = "legislativeSession_chancellorDiscardingPolicy"
const VETO: GameSubStatus = "legislativeSession_chancellorSeekingVeto"
const ENACTED: GameSubStatus = "legislativeSession_sessionEndedWithPolicyEnactment"
const VETOED: GameSubStatus = "legislativeSession_sessionEndedWithVeto"

const game: (rev: number, subStatus: GameSubStatus, changes?: Partial<GameData>) => GameData = (
  rev,
  subStatus,
  changes,
) =>
  ({
    place: "live",
    rev,
    status: subStatus.split("_")[0],
    subStatus,
    policies: { board: { liberal: 1, fascist: 2 } },
    ...changes,
  } as GameData)

const enacting: (policy: Policy) => Partial<GameData> = (policy) => ({
  policies: {
    board: { liberal: 1, fascist: 2, [policy]: policy === "liberal" ? 2 : 3 },
    drawPileCount: 8,
    discardPileCount: 6,
  },
})

test("the President discards one card, the Chancellor discards one and enacts the other", () => {
  expect(cardMoves(game(4, PRESIDENT), game(5, CHANCELLOR))).toEqual({ discards: 1 })
  expect(cardMoves(game(5, CHANCELLOR), game(6, ENACTED, enacting("fascist")))).toEqual({
    discards: 1,
    enacted: "fascist",
  })
  // The card that ends the game too
  expect(cardMoves(game(5, CHANCELLOR), game(6, "gameEnded_liberal", enacting("liberal")))).toEqual(
    { discards: 1, enacted: "liberal" },
  )
})

test("a veto sends both cards away, unless the President refuses it", () => {
  expect(cardMoves(game(5, CHANCELLOR), game(6, VETO))).toBeUndefined()
  expect(cardMoves(game(6, VETO), game(7, VETOED))).toEqual({ discards: 2 })
  expect(cardMoves(game(6, VETO), game(7, CHANCELLOR))).toBeUndefined()
  expect(cardMoves(game(6, VETO), game(7, "gameEnded_liberal"))).toBeUndefined()
})

test("no card moves when this screen missed a state, nor in an old game", () => {
  expect(cardMoves(undefined, game(5, CHANCELLOR))).toBeUndefined()
  expect(cardMoves(game(4, PRESIDENT), undefined)).toBeUndefined()
  expect(cardMoves(game(4, PRESIDENT), game(6, CHANCELLOR))).toBeUndefined()
  // The same state again, because someone's connection changed
  expect(cardMoves(game(5, CHANCELLOR), game(5, CHANCELLOR))).toBeUndefined()
  const old: Partial<GameData> = { place: "archived" }
  expect(cardMoves(game(4, PRESIDENT, old), game(5, CHANCELLOR, old))).toBeUndefined()
  // Enacted from the top of the pile, after 3 failed governments
  expect(
    cardMoves(game(5, "election_votingEnded"), game(6, ENACTED, enacting("fascist"))),
  ).toBeUndefined()
})

const NOMINATION: GameSubStatus = "election_presidentChoosingChancellor"

/** The result of a vote, among 5 players. */
const voted: (hasSucceeded: boolean) => Partial<GameData> = (hasSucceeded) => ({
  currentSession: { hasSucceeded } as GameData["currentSession"],
  players: { alive: () => Array.from({ length: 5 }) } as unknown as GameData["players"],
})

test("a rejected government and a veto are failures, and the third one enacts the top policy", () => {
  const rejected: GameData = game(5, "election_votingEnded", voted(false))
  expect(failure(rejected, game(6, NOMINATION))).toEqual({ topPolicy: undefined })
  expect(failure(rejected, game(6, NOMINATION, enacting("liberal")))).toEqual({
    topPolicy: "liberal",
  })
  // The policy that ends the game too
  expect(failure(rejected, game(6, "gameEnded_fascist", enacting("fascist")))).toEqual({
    topPolicy: "fascist",
  })
  expect(failure(game(5, VETOED), game(6, NOMINATION))).toEqual({ topPolicy: undefined })
})

test("nothing failed after an election that succeeded, nor when this screen missed a state", () => {
  expect(failure(game(5, "election_votingEnded", voted(true)), game(6, PRESIDENT))).toBeUndefined()
  const rejected: GameData = game(5, "election_votingEnded", voted(false))
  expect(failure(rejected, game(7, NOMINATION))).toBeUndefined()
  // Somebody's connection changed, or somebody left
  expect(failure(rejected, rejected)).toBeUndefined()
  expect(failure(rejected, game(6, "gameEnded_liberal"))).toBeUndefined()
  expect(failure(undefined, rejected)).toBeUndefined()
})

test("those who only see backs see any of them leave", () => {
  const backs: undefined[] = [undefined, undefined, undefined]
  const seen: (number | undefined)[] = [0, 0.34, 0.99].map((value) =>
    cardThatLeaves(backs, { discards: 1 }, () => value),
  )
  expect(seen).toEqual([0, 1, 2])
  // Also when it is known which policy was enacted
  const both: (number | undefined)[] = [0, 0.99].map((value) =>
    cardThatLeaves(backs.slice(1), { discards: 1, enacted: "liberal" }, () => value),
  )
  expect(both).toEqual([0, 1])
})

test("those who see the faces see the right one leave, or none if they can't know", () => {
  expect(cardThatLeaves(["liberal", "fascist"], { discards: 1, enacted: "fascist" })).toBe(0)
  expect(cardThatLeaves(["liberal", "fascist"], { discards: 1, enacted: "liberal" })).toBe(1)
  expect(cardThatLeaves(["liberal", "liberal"], { discards: 1, enacted: "liberal" }, () => 0)).toBe(
    0,
  )
  expect(cardThatLeaves(["liberal", "fascist", "fascist"], { discards: 1 })).toBeUndefined()
  expect(cardThatLeaves(["liberal", "fascist"], { discards: 2 }, () => 0)).toBe(0)
})
