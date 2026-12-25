import { expect, test } from "@playwright/test"

import {
  gameBeingPlayed,
  hasPhoneToConfirm,
  hasVerifiedEmail,
  isReadyToPlay,
  isSameEmail,
  isValidEmail,
  RECENT_GAME_MS,
} from "$lib/account"
import type { GameInfo } from "$lib/api_client"
import type { User } from "$lib/user"

const NOW: number = 1_800_000_000_000
const MINUTE_MS: number = 60_000

const PLAYER: User = {
  uid: "uid",
  name: "alice",
  googleName: undefined,
  googleEmail: undefined,
  phoneNumber: "+15550000001",
  email: "alice@example.com",
  emailVerified: true,
  signInMethods: ["phone", "password"],
}

function game(code: string, overrides: Partial<GameInfo> = {}): GameInfo {
  return {
    code,
    createdAt: NOW - 10 * MINUTE_MS,
    startedAt: NOW - 5 * MINUTE_MS,
    playerCount: 5,
    visibility: "private",
    status: "election",
    ...overrides,
  }
}

test("an email counts once it is verified", () => {
  expect(hasVerifiedEmail(PLAYER)).toBe(true)
  expect(hasVerifiedEmail({ ...PLAYER, emailVerified: false })).toBe(false)
  expect(hasVerifiedEmail({ ...PLAYER, email: undefined, emailVerified: false })).toBe(false)
  expect(hasVerifiedEmail(undefined)).toBe(false)
})

test("a player also needs a nickname to play", () => {
  expect(isReadyToPlay(PLAYER)).toBe(true)
  expect(isReadyToPlay({ ...PLAYER, name: undefined })).toBe(false)
  expect(isReadyToPlay({ ...PLAYER, emailVerified: false })).toBe(false)
  expect(isReadyToPlay(undefined)).toBe(false)
})

test("the phone number is only in doubt after a new password for the account's email", () => {
  expect(hasPhoneToConfirm(PLAYER, "Alice@Example.com ")).toBe(true)
  expect(hasPhoneToConfirm(PLAYER, "bob@example.com")).toBe(false)
  expect(hasPhoneToConfirm(PLAYER, undefined)).toBe(false)
  expect(hasPhoneToConfirm({ ...PLAYER, phoneNumber: "" }, "alice@example.com")).toBe(false)
  expect(hasPhoneToConfirm({ ...PLAYER, email: undefined }, "alice@example.com")).toBe(false)
  expect(hasPhoneToConfirm(undefined, "alice@example.com")).toBe(false)
})

test("an email is the same whatever its case", () => {
  expect(isSameEmail("a@example.com", " A@Example.com")).toBe(true)
  expect(isSameEmail("a@example.com", "b@example.com")).toBe(false)
  expect(isSameEmail(undefined, "")).toBe(false)
})

test("the game being played is the last one that started", () => {
  const older: GameInfo = game("111111", { startedAt: NOW - 60 * MINUTE_MS })
  const latest: GameInfo = game("222222")
  expect(gameBeingPlayed([older, latest], NOW)).toBe(latest)
  expect(gameBeingPlayed([latest, older], NOW)).toBe(latest)
})

test("a game that is over, put away, not started or old isn't being played", () => {
  for (const overrides of [
    { status: "gameEnded" },
    { archived: true },
    { status: "waiting", startedAt: undefined },
    { startedAt: NOW - RECENT_GAME_MS },
  ] as Partial<GameInfo>[]) {
    expect(gameBeingPlayed([game("111111", overrides)], NOW)).toBeUndefined()
  }
  expect(gameBeingPlayed([], NOW)).toBeUndefined()
  // Just inside the limit
  const long: GameInfo = game("111111", { startedAt: NOW - RECENT_GAME_MS + 1 })
  expect(gameBeingPlayed([long], NOW)).toBe(long)
})

test("only a text that looks like an email is accepted, whatever is around it", () => {
  for (const email of ["sam@example.com", " Sam.B+game@mail.example.co ", "sam@exämple.com"]) {
    expect(isValidEmail(email), email).toBe(true)
  }
  for (const text of ["", "sam", "sam@example", "@example.com", "sam b@example.com"]) {
    expect(isValidEmail(text), text).toBe(false)
  }
})
