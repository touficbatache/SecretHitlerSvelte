import { expect, test } from "@playwright/test"

import {
  clearLocalSession,
  forgetKeptNickname,
  isInstallHintDismissed,
  isVerifyingEmail,
  keepNickname,
  readGameCode,
  readGameKey,
  readKeptNickname,
  readLinkSentTo,
  readPasswordResetEmail,
  readRememberedSettings,
  rememberGameKey,
  rememberInstallHintDismissed,
  rememberLinkSentTo,
  rememberPasswordReset,
  rememberVerifyingEmail,
  startLocalSession,
  writeGameCode,
  writeRememberedSettings,
} from "$lib/local_session"

function fakeStorage(): Storage {
  const items: Map<string, string> = new Map()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear(),
    key: () => null,
    get length() {
      return items.size
    },
  }
}

function blockedStorage(): Storage {
  const fail: () => never = () => {
    throw new DOMException("The operation is insecure.", "SecurityError")
  }
  return { ...fakeStorage(), getItem: fail, setItem: fail, removeItem: fail }
}

test("remembers the current game", () => {
  globalThis.localStorage = fakeStorage()
  writeGameCode("123456")
  expect(readGameCode()).toBe("123456")

  writeGameCode("")
  expect(readGameCode()).toBeUndefined()
})

test("remembers where the current game will be archived, and no other game", () => {
  globalThis.localStorage = fakeStorage()
  writeGameCode("123456")
  rememberGameKey("1700000000000-123456")
  writeGameCode("123456")
  expect(readGameKey("123456")).toBe("1700000000000-123456")
  expect(readGameKey("654321")).toBeUndefined()

  writeGameCode("654321")
  writeGameCode("123456")
  expect(readGameKey("123456")).toBeUndefined()
})

test("signing out forgets the game and the remembered settings", () => {
  globalThis.localStorage = fakeStorage()
  writeGameCode("123456")
  writeRememberedSettings("{}")
  expect(readRememberedSettings()).toBe("{}")
  clearLocalSession()
  expect(readGameCode()).toBeUndefined()
  expect(readRememberedSettings()).toBeUndefined()
})

test("another player starts fresh, and a tab that notices it late changes nothing", () => {
  globalThis.localStorage = fakeStorage()
  // Saved by a version of the app that didn't say whose game it was
  writeGameCode("123456")
  startLocalSession("alice")
  expect(readGameCode()).toBe("123456")

  writeRememberedSettings("{}")
  startLocalSession("bob")
  expect(readGameCode()).toBeUndefined()
  expect(readRememberedSettings()).toBeUndefined()

  writeGameCode("654321")
  startLocalSession("bob")
  expect(readGameCode()).toBe("654321")
})

test("remembers that an email is being verified, for this player only", () => {
  globalThis.localStorage = fakeStorage()
  expect(isVerifyingEmail()).toBe(false)
  rememberVerifyingEmail(true)
  expect(isVerifyingEmail()).toBe(true)
  rememberVerifyingEmail(false)
  expect(isVerifyingEmail()).toBe(false)

  rememberVerifyingEmail(true)
  clearLocalSession()
  expect(isVerifyingEmail()).toBe(false)
})

test("remembers where the link was sent, until the email is verified or replaced", () => {
  globalThis.localStorage = fakeStorage()
  rememberVerifyingEmail(true)
  rememberLinkSentTo("a@example.com")
  rememberVerifyingEmail(true)
  expect(readLinkSentTo()).toBe("a@example.com")
  rememberVerifyingEmail(false)
  expect(readLinkSentTo()).toBeUndefined()

  rememberLinkSentTo("a@example.com")
  clearLocalSession()
  expect(readLinkSentTo()).toBeUndefined()
})

test("a kept nickname survives a sign-out, but not another player's sign-in", () => {
  globalThis.localStorage = fakeStorage()
  startLocalSession("alice")
  keepNickname("alice", "al/ice")
  clearLocalSession()
  startLocalSession("alice")
  expect(readKeptNickname("alice")).toBe("al/ice")
  expect(readKeptNickname("ali")).toBeUndefined()

  clearLocalSession()
  startLocalSession("bob")
  expect(readKeptNickname("alice")).toBeUndefined()

  keepNickname("bob", "bob")
  forgetKeptNickname()
  expect(readKeptNickname("bob")).toBeUndefined()
})

test("the email of a password reset outlives the sign-out and the sign-in around it", () => {
  globalThis.localStorage = fakeStorage()
  rememberPasswordReset("a@example.com")
  clearLocalSession()
  startLocalSession("alice")
  expect(readPasswordResetEmail()).toBe("a@example.com")
  rememberPasswordReset(undefined)
  expect(readPasswordResetEmail()).toBeUndefined()
})

test("the install hint stays dismissed, also after signing out", () => {
  globalThis.localStorage = fakeStorage()
  expect(isInstallHintDismissed()).toBe(false)
  rememberInstallHintDismissed()
  clearLocalSession()
  expect(isInstallHintDismissed()).toBe(true)
})

test("blocked storage doesn't break the app: nothing is remembered", () => {
  globalThis.localStorage = blockedStorage()
  expect(() => writeGameCode("123456")).not.toThrow()
  expect(readGameCode()).toBeUndefined()
  expect(() => writeRememberedSettings("{}")).not.toThrow()
  expect(readRememberedSettings()).toBeUndefined()
  expect(() => rememberVerifyingEmail(true)).not.toThrow()
  expect(isVerifyingEmail()).toBe(false)
  expect(() => startLocalSession("alice")).not.toThrow()
  expect(() => rememberInstallHintDismissed()).not.toThrow()
  expect(isInstallHintDismissed()).toBe(false)
})
