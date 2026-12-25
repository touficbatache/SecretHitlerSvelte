import { expect, test } from "@playwright/test"

import type { GameData } from "$lib/game_data"
import { gameDataFromView, type StoredView } from "$lib/player_view"

/** Ann's view of a 6-player game: a liberal, she only knows her own role. */
function view(overrides: Partial<StoredView> = {}): StoredView {
  return {
    ownerId: "ann",
    visibility: "private",
    status: "election",
    subStatus: "election_voting",
    gameType: "fiveSix",
    players: [
      { id: "ben", name: "ben" },
      {
        id: "ann",
        name: "ann",
        role: "liberal",
        assetReference: "liberal_1",
        membership: "liberal",
      },
      { id: "cat", name: "cat" },
      { id: "dan", name: "dan" },
      { id: "eve", name: "eve" },
      { id: "fay", name: "fay" },
    ],
    currentSession: { presidentId: "ben", chancellorId: "cat" },
    ...overrides,
  }
}

const votes: (data: GameData) => unknown[] = (data) => data.players.all.map((p) => p.vote())
const names: (players: { name: string }[]) => string = (players) =>
  players.map((p) => p.name).join(" ")

test("the player sees themselves, and the others in their order around the table", () => {
  const data: GameData = gameDataFromView(view(), { ann: true, ben: true, cat: false }, "ann")
  expect(data.isOwner).toBe(true)
  expect(data.players.self.name).toBe("ann")
  expect(names(data.players.others)).toBe("cat dan eve fay ben")
  expect(names(data.players.all.filter((p) => p.isConnected))).toBe("ben ann")
  expect(data.currentSession?.president()?.name).toBe("ben")
  expect(data.currentSession?.chancellor()?.name).toBe("cat")
})

test("only the roles in the view are visible, and nobody else has a team", () => {
  const data: GameData = gameDataFromView(view(), {}, "ann")
  expect(data.players.visibleRolePlayerIds()).toEqual(["ann"])
  expect(names(data.players.liberals)).toBe("ann")
  expect(data.players.fascists).toEqual([])
})

test("an open vote shows who voted, and only the player's own vote", () => {
  const voting: GameData = gameDataFromView(
    view({
      ownVote: false,
      currentSession: { presidentId: "ben", chancellorId: "cat", voted: { ann: true, dan: true } },
    }),
    {},
    "ann",
  )
  expect(votes(voting)).toEqual([undefined, false, undefined, "secret", undefined, undefined])
})

test("a finished vote shows every vote", () => {
  const ended: GameData = gameDataFromView(
    view({
      subStatus: "election_votingEnded",
      currentSession: {
        voted: { ann: true, ben: true, cat: true },
        votes: { ann: false, ben: true, cat: true },
      },
    }),
    {},
    "ann",
  )
  expect(votes(ended)).toEqual([true, false, true, undefined, undefined, undefined])
})

test("the last elected government can't be Chancellor, nor can the President and the dead", () => {
  const limits: Partial<StoredView> = {
    lastSuccessfulPresidentId: "dan",
    lastSuccessfulChancellorId: "eve",
  }
  const six: GameData = gameDataFromView(view(limits), {}, "ann")
  expect(names(six.players.eligibleForChancellor())).toBe("ann cat fay")

  // With 5 players alive, the last elected President can be chosen again
  const players: StoredView["players"] = view().players.map((player) =>
    player.id === "fay" ? { ...player, isExecuted: true } : player,
  )
  const five: GameData = gameDataFromView(view({ ...limits, players }), {}, "ann")
  expect(names(five.players.eligibleForChancellor())).toBe("ann cat dan")
})

test("the hand is a list of policies, and what the database leaves out has a value", () => {
  expect(
    gameDataFromView(view({ hand: "liberal,fascist" }), {}, "ann").currentSession?.hand,
  ).toEqual(["liberal", "fascist"])

  const lobby: GameData = gameDataFromView(
    { ownerId: "ben", visibility: "public", status: "waiting", players: view().players },
    {},
    "ann",
  )
  expect(lobby.isOwner).toBe(false)
  expect(lobby.electionTracker).toBe(0)
  expect(lobby.pictures).toEqual([])
  expect(lobby.policies).toEqual({ board: undefined, drawPileCount: 0, discardPileCount: 0 })
  expect(lobby.currentSession?.hand).toBeUndefined()
})

test("what just happened comes through: the revision, the enacted policy and the execution", () => {
  const data: GameData = gameDataFromView(
    view({ rev: 12, currentSession: { enactedPolicy: "fascist", executedPlayerId: "dan" } }),
    {},
    "ann",
  )
  expect(data.rev).toBe(12)
  expect(data.currentSession?.enactedPolicy).toBe("fascist")
  expect(data.currentSession?.executedPlayerId).toBe("dan")
  // Never the same as "the next one": a game without a revision shows no news
  expect(gameDataFromView(view(), {}, "ann").rev).toBe(0)
})

test("the next game's code comes through, and is undefined until someone plays again", () => {
  const over: Partial<StoredView> = { status: "gameEnded", subStatus: "gameEnded_liberal" }
  expect(gameDataFromView(view(over), {}, "ann").nextGameCode).toBeUndefined()
  expect(gameDataFromView(view({ ...over, nextGameCode: "012345" }), {}, "ann").nextGameCode).toBe(
    "012345",
  )
})
