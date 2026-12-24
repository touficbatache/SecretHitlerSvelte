import { expect, test } from "@playwright/test"

import { type EndingWatch, LAST_POLICY_PAUSE_MS, NOTHING_SEEN, watchEnding } from "$lib/game_ending"

const running: (enactedPolicies: number) => { hasEnded: boolean; enactedPolicies: number } = (
  enactedPolicies,
) => ({ hasEnded: false, enactedPolicies })
const ended: (enactedPolicies: number) => { hasEnded: boolean; enactedPolicies: number } = (
  enactedPolicies,
) => ({ hasEnded: true, enactedPolicies })

/** What the screen remembers after receiving these games, in order. */
function after(...games: { hasEnded: boolean; enactedPolicies: number }[]): EndingWatch {
  return games.reduce(watchEnding, NOTHING_SEEN)
}

test.describe("watchEnding", () => {
  test("a running game has no ending to show", () => {
    expect(after(running(3)).pauseMs).toBeUndefined()
    expect(after(running(3), running(4)).pauseMs).toBeUndefined()
  })

  test("the Chancellor's last policy stays in view before the ending window", () => {
    expect(after(running(8), ended(9)).pauseMs).toBe(LAST_POLICY_PAUSE_MS)
  })

  test("so does the frustrated populace's", () => {
    // The failed vote was on screen with 7 policies; the next update has the 8th and the end
    expect(after(running(6), running(7), running(7), ended(8)).pauseMs).toBe(LAST_POLICY_PAUSE_MS)
  })

  test("a game that had already ended when the screen opened shows its ending at once", () => {
    expect(after(ended(9)).pauseMs).toBe(0)
  })

  test("an ending without a new policy opens at once: Hitler elected or executed", () => {
    expect(after(running(6), ended(6)).pauseMs).toBe(0)
  })

  test("a screen that missed more than the last policy shows the ending at once", () => {
    // Phone locked at 7 policies: the 8th and the 9th were enacted meanwhile
    expect(after(running(7), ended(9)).pauseMs).toBe(0)
  })

  test("later updates of an ended game neither restart nor cut the pause", () => {
    const paused: EndingWatch = after(running(8), ended(9))
    expect(watchEnding(paused, ended(9))).toBe(paused)

    const atOnce: EndingWatch = after(ended(9))
    expect(watchEnding(atOnce, ended(9))).toBe(atOnce)
  })

  test("a game that runs again starts over", () => {
    expect(after(running(8), ended(9), running(0)).pauseMs).toBeUndefined()
    expect(after(running(8), ended(9), running(0), ended(0)).pauseMs).toBe(0)
  })
})
