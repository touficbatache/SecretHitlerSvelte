import { type Database, get, ref, update } from "firebase/database"

import { readRememberedSettings, writeRememberedSettings } from "$lib/local_session"

/**
 * A player's settings, saved in their account (users/{uid}/settings in the database), so they
 * follow them on every device. Only the player can read or write them (database.rules.json).
 */
export interface UserSettings {
  streamerMode: boolean
  /** Default of "Skip long intro" when starting a game. */
  skipLongIntro: boolean
  /** Default of "Hide avatars in info" when starting a game. */
  hidePicsGameInfo: boolean
}

export const DEFAULT_SETTINGS: UserSettings = {
  streamerMode: false,
  skipLongIntro: false,
  hidePicsGameInfo: false,
}

/**
 * What applies when a player's settings can't be read and this device has never read them:
 * streamer mode on, so the game code stays hidden. A streamer's code shown by mistake can't be
 * taken back, while a code hidden by mistake can still be copied or revealed.
 */
export const UNKNOWN_SETTINGS: UserSettings = { ...DEFAULT_SETTINGS, streamerMode: true }

/** How long to wait for the settings before using the last known ones, such as when offline. */
const READ_TIMEOUT_MS: number = 3000

/** Where a player's settings are kept as last read from their account. Tests pass a fake one. */
export interface SettingsMemory {
  read: (uid: string) => UserSettings | undefined
  write: (uid: string, settings: UserSettings) => void
}

/** On this device (see local_session.ts), for one player at a time. */
export const deviceMemory: SettingsMemory = {
  read(uid: string): UserSettings | undefined {
    try {
      const remembered: { uid?: unknown; settings?: unknown } = JSON.parse(
        readRememberedSettings() ?? "{}",
      )
      return remembered.uid === uid ? parseSettings(remembered.settings) : undefined
    } catch {
      return undefined
    }
  },
  write(uid: string, settings: UserSettings): void {
    writeRememberedSettings(JSON.stringify({ uid, settings }))
  },
}

/** Settings as stored: anything missing or malformed reads as its default. */
export function parseSettings(stored: unknown): UserSettings {
  const value: Record<string, unknown> =
    typeof stored === "object" && stored !== null ? (stored as Record<string, unknown>) : {}
  const flag: (name: keyof UserSettings) => boolean = (name: keyof UserSettings) =>
    typeof value[name] === "boolean" ? (value[name] as boolean) : DEFAULT_SETTINGS[name]
  return {
    streamerMode: flag("streamerMode"),
    skipLongIntro: flag("skipLongIntro"),
    hidePicsGameInfo: flag("hidePicsGameInfo"),
  }
}

/**
 * The player's settings from `read`. If they don't come within `timeoutMs`, or the read fails:
 * the ones last read on this device, so a slow connection never silently turns streamer mode
 * off, or UNKNOWN_SETTINGS when there are none.
 */
export async function settingsOrLastKnown(
  uid: string,
  read: () => Promise<unknown>,
  memory: SettingsMemory = deviceMemory,
  timeoutMs: number = READ_TIMEOUT_MS,
): Promise<UserSettings> {
  // Remembered whenever they arrive, even too late for this call
  const stored: Promise<UserSettings> = (async () => {
    const settings: UserSettings = parseSettings(await read())
    memory.write(uid, settings)
    return settings
  })()
  const timeout: Promise<undefined> = new Promise((resolve) =>
    setTimeout(() => resolve(undefined), timeoutMs),
  )
  try {
    const settings: UserSettings | undefined = await Promise.race([stored, timeout])
    if (settings !== undefined) return settings
    console.warn("The player's settings are slow to load, using the last known ones")
  } catch (error) {
    console.warn("Couldn't read the player's settings, using the last known ones:", error)
  }
  return memory.read(uid) ?? UNKNOWN_SETTINGS
}

/** The player's settings, or the last known ones if they can't be read in time. */
export function readUserSettings(db: Database, uid: string): Promise<UserSettings> {
  return settingsOrLastKnown(uid, () =>
    get(ref(db, `users/${uid}/settings`)).then((snapshot) => snapshot.val()),
  )
}

export async function saveUserSetting(
  db: Database,
  uid: string,
  name: keyof UserSettings,
  value: boolean,
): Promise<void> {
  await update(ref(db, `users/${uid}/settings`), { [name]: value })
  rememberSetting(uid, name, value)
}

/** A setting was saved: the last known settings follow, in case the next read is slow. */
export function rememberSetting(
  uid: string,
  name: keyof UserSettings,
  value: boolean,
  memory: SettingsMemory = deviceMemory,
): void {
  const known: UserSettings | undefined = memory.read(uid)
  // With nothing known, one setting isn't enough to say what the others are
  if (known !== undefined) {
    memory.write(uid, { ...known, [name]: value })
  }
}
