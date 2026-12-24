import { expect, test } from "@playwright/test"

import { endingReason } from "$lib/game_ending"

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
