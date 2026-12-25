import { expect, test } from "@playwright/test"

import {
  clearLocalSession,
  isInstallHintDismissed,
  readGameCode,
  readRememberedSettings,
  rememberInstallHintDismissed,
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
  expect(() => startLocalSession("alice")).not.toThrow()
  expect(() => rememberInstallHintDismissed()).not.toThrow()
  expect(isInstallHintDismissed()).toBe(false)
})
