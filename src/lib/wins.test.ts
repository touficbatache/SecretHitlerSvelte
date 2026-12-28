import { expect, test } from "@playwright/test"

import { winsIn } from "./wins"

test("a win is a finished game won by the player's own team", () => {
  expect(winsIn([])).toEqual({ liberal: 0, fascist: 0 })
  expect(
    winsIn([
      { subStatus: "gameEnded_liberal", team: "liberal" },
      { subStatus: "gameEnded_liberal", team: "liberal" },
      { subStatus: "gameEnded_liberal", team: "fascist" },
      { subStatus: "gameEnded_fascist", team: "fascist" },
      { subStatus: "gameEnded_fascist", team: "liberal" },
      { subStatus: "gameEnded_fascist", team: "unknown" },
      // Still being played, and a lobby
      { subStatus: "election_voting" },
      {},
    ]),
  ).toEqual({ liberal: 2, fascist: 1 })
})

test("there is no number at all while a finished game doesn't say the player's team", () => {
  expect(
    winsIn([
      { subStatus: "gameEnded_liberal", team: "liberal" },
      { subStatus: "gameEnded_fascist" },
    ]),
  ).toBeUndefined()
})
