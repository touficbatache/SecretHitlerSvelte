import { expect, test } from "@playwright/test"
import { type Writable, writable } from "svelte/store"

import type { GameData, Policy } from "$lib/game_data"
import {
  enactment,
  enactmentMoment,
  executionText,
  type Moment,
  pauseMoment,
  recentEnactment,
} from "$lib/moments"
import type { GameSubStatus } from "$lib/phase"
import type { Player } from "$lib/player"

function game(rev: number, liberal: number, fascist: number, extra: object = {}): GameData {
  return {
    rev,
    status: "legislativeSession",
    policies: { board: { liberal, fascist } },
    ...extra,
  } as unknown as GameData
}

test.describe("enactment", () => {
  test("says which policy was enacted, by a government", () => {
    expect(enactment(game(7, 1, 2), game(8, 1, 3))).toEqual({ policy: "fascist", chaos: false })
    expect(enactment(game(7, 1, 2), game(8, 2, 2))).toEqual({ policy: "liberal", chaos: false })
  })

  test("the first policy of the game: the board isn't stored while it is empty", () => {
    const empty: GameData = game(7, 0, 0, { policies: { board: undefined } })
    expect(enactment(empty, game(8, 0, 1))?.policy).toBe("fascist")
  })

  test("says when it was chaos", () => {
    const failed: GameData = game(7, 1, 2, {
      pendingTransition: { at: 1, kind: "frustratedPopulace" },
    })
    expect(enactment(failed, game(8, 2, 2))).toEqual({ policy: "liberal", chaos: true })
  })

  test("nothing when the board doesn't change", () => {
    expect(enactment(game(7, 1, 2), game(8, 1, 2))).toBeUndefined()
  })

  test("nothing for the first state of a page, nor without a game", () => {
    expect(enactment(undefined, game(8, 1, 3))).toBeUndefined()
    expect(enactment(game(8, 1, 3), undefined)).toBeUndefined()
  })

  test("nothing after a gap, which a player back from a lost connection has", () => {
    expect(enactment(game(7, 1, 2), game(9, 1, 3))).toBeUndefined()
  })

  test("nothing when the same state comes again, or an older one", () => {
    expect(enactment(game(8, 1, 3), game(8, 1, 3))).toBeUndefined()
    expect(enactment(game(8, 1, 2), game(8, 1, 3))).toBeUndefined()
    expect(enactment(game(8, 1, 2), game(1, 1, 3))).toBeUndefined()
  })

  test("nothing once the game is over: the end screen says why", () => {
    const over: GameData = game(8, 1, 6, { status: "gameEnded" })
    expect(enactment(game(7, 1, 5), over)).toBeUndefined()
  })
})

test("the texts of an enactment", () => {
  expect(enactmentMoment({ policy: "liberal", chaos: false })).toEqual({
    text: "A liberal policy was enacted",
    policy: "liberal",
  })
  expect(enactmentMoment({ policy: "fascist", chaos: true }).text).toBe(
    "After 3 failed governments, a fascist policy was enacted",
  )
})

test.describe("pauseMoment", () => {
  const paused: (subStatus: GameSubStatus, enactedPolicy?: Policy) => GameData = (
    subStatus,
    enactedPolicy,
  ) => game(8, 1, 3, { subStatus, currentSession: { enactedPolicy } })

  test("says how the legislative session ended", () => {
    expect(pauseMoment(paused("legislativeSession_sessionEndedWithVeto"))).toEqual({
      text: "The President accepted the veto, no policy was enacted",
    })
    const enacted: GameSubStatus = "legislativeSession_sessionEndedWithPolicyEnactment"
    expect(pauseMoment(paused(enacted, "liberal"))).toEqual({
      text: "A liberal policy was enacted",
      policy: "liberal",
    })
    expect(pauseMoment(paused(enacted))).toEqual({ text: "A policy was enacted" })
  })

  test("nothing in the phases that have a window", () => {
    expect(pauseMoment(paused("election_votingEnded"))).toBeUndefined()
    expect(pauseMoment(undefined)).toBeUndefined()
  })
})

test("recentEnactment says a policy was enacted, unless a pause already does", () => {
  const states: Writable<GameData | null | undefined> = writable(undefined)
  const seen: (string | undefined)[] = []
  const stop: () => void = recentEnactment(states).subscribe((moment: Moment | undefined) =>
    seen.push(moment?.text),
  )
  states.set(game(7, 1, 2))
  states.set(game(8, 1, 3, { subStatus: "legislativeSession_sessionEndedWithPolicyEnactment" }))
  expect(seen).toEqual([undefined])
  // Two states that arrive together: the first one still counts
  states.set(game(9, 2, 3))
  states.set(game(10, 2, 3))
  expect(seen).toEqual([undefined, "A liberal policy was enacted"])
  // A spectator's game that was closed
  states.set(null)
  states.set(game(11, 2, 4))
  expect(seen).toHaveLength(2)
  stop()
})

test("an executed player is named, and told so on their own screen", () => {
  expect(executionText({ name: "eve", self: false } as Player)).toBe("eve was executed")
  expect(executionText({ name: "eve", self: true } as Player)).toBe("You were executed")
})
