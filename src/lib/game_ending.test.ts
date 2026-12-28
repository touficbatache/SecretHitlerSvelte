import { expect, test } from "@playwright/test"

import { endingReason, PLAY_AGAIN_MS, playAgainTimeLeft } from "$lib/game_ending"

test.describe("endingReason", () => {
  test("a full side of the board won the game", () => {
    expect(endingReason("liberal", { liberal: 5, fascist: 5 })).toMatch(/Five liberal/)
    expect(endingReason("fascist", { liberal: 4, fascist: 6 })).toMatch(/Six fascist/)
  })

  test("otherwise Hitler ended it, without a new policy", () => {
    expect(endingReason("fascist", { liberal: 4, fascist: 5 })).toBe(
      "Hitler was elected Chancellor",
    )
    expect(endingReason("liberal", { liberal: 4, fascist: 5 })).toBe("Hitler was executed")
    expect(endingReason("liberal", undefined)).toBe("Hitler was executed")
  })
})

test("Play again shows for an hour after the end, and while the end isn't archived yet", () => {
  expect(playAgainTimeLeft(undefined, 5000)).toBe(PLAY_AGAIN_MS)
  expect(playAgainTimeLeft(5000, 5000 + PLAY_AGAIN_MS - 1)).toBe(1)
  expect(playAgainTimeLeft(5000, 5000 + PLAY_AGAIN_MS)).toBe(0)
  expect(playAgainTimeLeft(5000, 5000 + 2 * PLAY_AGAIN_MS)).toBe(0)
})
