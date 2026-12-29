import { expect, test } from "@playwright/test"

import {
  canAskForNickname,
  isGameRoute,
  isStandalonePage,
  needsVerifiedEmail,
  routeForPhase,
} from "$lib/routing"

test.describe("routeForPhase", () => {
  test("sends players without a game home", () => {
    expect(routeForPhase(undefined, "election")).toBe("/")
  })

  test("matches each status to its page", () => {
    expect(routeForPhase("123456", "waiting")).toBe("/waitingRoom")
    expect(routeForPhase("123456", "settingUp")).toBe("/intro")
    expect(routeForPhase("123456", "election")).toBe("/gameplay")
    expect(routeForPhase("123456", "presidentialPower")).toBe("/gameplay")
    expect(routeForPhase("123456", "gameEnded")).toBe("/gameplay")
  })

  test("stays put while loading or while the game is being closed", () => {
    expect(routeForPhase("123456", undefined)).toBe(undefined)
    expect(routeForPhase("123456", "deleted")).toBe(undefined)
  })
})

test.describe("isGameRoute", () => {
  test("uses SvelteKit route ids, which start with a slash", () => {
    expect(isGameRoute("/gameplay")).toBe(true)
    expect(isGameRoute("/waitingRoom")).toBe(true)
    expect(isGameRoute("/intro")).toBe(true)
    expect(isGameRoute("gameplay")).toBe(false)
    expect(isGameRoute("/history")).toBe(false)
    expect(isGameRoute(null)).toBe(false)
  })
})

test("only the design page does without an account and the server", () => {
  expect(isStandalonePage("/design")).toBe(true)
  expect(isStandalonePage("/design/[screen]")).toBe(true)
  for (const routeId of ["/(home)", "/(home)/login", "/gameplay", "/watch/[code]", null]) {
    expect(isStandalonePage(routeId)).toBe(false)
  }
})

test.describe("canAskForNickname", () => {
  test("never over a game, played or watched", () => {
    for (const routeId of [
      "/waitingRoom",
      "/intro",
      "/gameplay",
      "/watch/[code]",
      "/history/[id]",
    ]) {
      expect(canAskForNickname(routeId)).toBe(false)
    }
  })

  test("everywhere else, before a game is created or joined", () => {
    for (const routeId of [
      "/(home)",
      "/createGame",
      "/joinGame",
      "/join/[code]",
      "/history",
      null,
    ]) {
      expect(canAskForNickname(routeId)).toBe(true)
    }
  })
})

test.describe("needsVerifiedEmail", () => {
  test("on every page where a game starts, and on those about the player", () => {
    for (const routeId of [
      "/(home)",
      "/createGame",
      "/joinGame",
      "/join/[code]",
      "/playAgain",
      "/(home)/account",
      "/(home)/profile",
    ]) {
      expect(needsVerifiedEmail(routeId)).toBe(true)
    }
  })

  test("never in a game, nor to read the history, watch or sign out", () => {
    for (const routeId of [
      "/waitingRoom",
      "/intro",
      "/gameplay",
      "/reconnect",
      "/history",
      "/history/[id]",
      "/watch/[code]",
      "/(home)/login",
      "/logout",
      null,
    ]) {
      expect(needsVerifiedEmail(routeId)).toBe(false)
    }
  })
})
