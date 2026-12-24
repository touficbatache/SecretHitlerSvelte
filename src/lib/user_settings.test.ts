import { expect, test } from "@playwright/test"

import {
  DEFAULT_SETTINGS,
  deviceMemory,
  parseSettings,
  rememberSetting,
  type SettingsMemory,
  settingsOrLastKnown,
  UNKNOWN_SETTINGS,
  type UserSettings,
} from "$lib/user_settings"

test("a player without saved settings gets the defaults", () => {
  expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS)
  expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS)
  expect(DEFAULT_SETTINGS).toEqual({
    streamerMode: false,
    skipLongIntro: false,
    hidePicsGameInfo: false,
  })
})

test("saved settings are used, and anything missing or malformed reads as its default", () => {
  expect(
    parseSettings({ streamerMode: true, skipLongIntro: true, hidePicsGameInfo: true }),
  ).toEqual({ streamerMode: true, skipLongIntro: true, hidePicsGameInfo: true })
  expect(parseSettings({ streamerMode: true, skipLongIntro: "yes", other: true })).toEqual({
    streamerMode: true,
    skipLongIntro: false,
    hidePicsGameInfo: false,
  })
  expect(parseSettings("true")).toEqual(DEFAULT_SETTINGS)
})

function fakeMemory(remembered: Record<string, UserSettings> = {}): SettingsMemory {
  return {
    read: (uid: string) => remembered[uid],
    write: (uid: string, settings: UserSettings) => void (remembered[uid] = settings),
  }
}

const STREAMER: UserSettings = { streamerMode: true, skipLongIntro: false, hidePicsGameInfo: true }
const never: () => Promise<unknown> = () => new Promise(() => undefined)
const sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))

/** Runs `body` with console.warn silenced: a slow or failed read is logged. */
async function quietly<T>(body: () => Promise<T>): Promise<T> {
  const consoleWarn: typeof console.warn = console.warn
  console.warn = () => undefined
  try {
    return await body()
  } finally {
    console.warn = consoleWarn
  }
}

test("settings read in time are used, and remembered on the device", async () => {
  const memory: SettingsMemory = fakeMemory()
  expect(await settingsOrLastKnown("alice", async () => STREAMER, memory, 50)).toEqual(STREAMER)
  expect(memory.read("alice")).toEqual(STREAMER)

  // An account without settings is known too: the defaults, streamer mode off
  expect(await settingsOrLastKnown("bob", async () => null, memory, 50)).toEqual(DEFAULT_SETTINGS)
  expect(memory.read("bob")).toEqual(DEFAULT_SETTINGS)
})

test("a slow read keeps streamer mode on: the last known settings are used", async () => {
  const memory: SettingsMemory = fakeMemory({ alice: STREAMER })
  const settings: UserSettings = await quietly(() =>
    settingsOrLastKnown("alice", never, memory, 20),
  )
  expect(settings).toEqual(STREAMER)
})

test("a failed read keeps streamer mode on: the last known settings are used", async () => {
  const memory: SettingsMemory = fakeMemory({ alice: STREAMER })
  const failing: () => Promise<unknown> = async () => {
    throw new Error("Client is offline")
  }
  expect(await quietly(() => settingsOrLastKnown("alice", failing, memory, 20))).toEqual(STREAMER)
})

test("with nothing known, a slow or failed read hides the game code rather than show it", async () => {
  expect(UNKNOWN_SETTINGS).toEqual({ ...DEFAULT_SETTINGS, streamerMode: true })
  // Another player's settings on the same device don't count
  const memory: SettingsMemory = fakeMemory({ bob: DEFAULT_SETTINGS })
  expect(await quietly(() => settingsOrLastKnown("alice", never, memory, 20))).toEqual(
    UNKNOWN_SETTINGS,
  )
  const failing: () => Promise<unknown> = () => {
    throw new Error("No database")
  }
  expect(await quietly(() => settingsOrLastKnown("alice", failing, memory, 20))).toEqual(
    UNKNOWN_SETTINGS,
  )
})

test("settings that arrive too late are remembered for the next time", async () => {
  const memory: SettingsMemory = fakeMemory()
  const slow: () => Promise<unknown> = () => sleep(60).then(() => STREAMER)
  expect(await quietly(() => settingsOrLastKnown("alice", slow, memory, 20))).toEqual(
    UNKNOWN_SETTINGS,
  )
  await sleep(80)
  expect(memory.read("alice")).toEqual(STREAMER)
  expect(await quietly(() => settingsOrLastKnown("alice", never, memory, 20))).toEqual(STREAMER)
})

/** A localStorage that fails like a blocked one when `blocked` is set. */
function fakeStorage(items: Map<string, string>, blocked: () => boolean): Storage {
  const check: () => void = () => {
    if (blocked()) throw new DOMException("The operation is insecure.", "SecurityError")
  }
  return {
    getItem: (key: string) => (check(), items.get(key) ?? null),
    setItem: (key: string, value: string) => (check(), void items.set(key, value)),
    removeItem: (key: string) => (check(), void items.delete(key)),
    clear: () => items.clear(),
    key: () => null,
    get length() {
      return items.size
    },
  }
}

test("the device remembers one player's settings, and survives blocked or broken storage", () => {
  const items: Map<string, string> = new Map()
  let blocked: boolean = false
  globalThis.localStorage = fakeStorage(items, () => blocked)
  expect(deviceMemory.read("alice")).toBeUndefined()
  deviceMemory.write("alice", STREAMER)
  expect(deviceMemory.read("alice")).toEqual(STREAMER)
  expect(deviceMemory.read("bob")).toBeUndefined()

  items.set("userSettings", "not json")
  expect(deviceMemory.read("alice")).toBeUndefined()

  blocked = true
  expect(() => deviceMemory.write("alice", STREAMER)).not.toThrow()
  expect(deviceMemory.read("alice")).toBeUndefined()
})

test("a saved setting updates the last known settings, so a slow read doesn't undo it", async () => {
  const memory: SettingsMemory = fakeMemory({ alice: DEFAULT_SETTINGS })
  rememberSetting("alice", "streamerMode", true, memory)
  expect(await quietly(() => settingsOrLastKnown("alice", never, memory, 20))).toEqual({
    ...DEFAULT_SETTINGS,
    streamerMode: true,
  })

  // With nothing known, one saved setting doesn't make up the others
  rememberSetting("bob", "skipLongIntro", true, memory)
  expect(memory.read("bob")).toBeUndefined()
})
