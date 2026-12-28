/**
 * Games that are put away. The server moves a finished game to the archive as soon as it ends, and a
 * game that everyone left after two days. Each player, and everyone who was watching, then has their
 * own last view of it there, under the game's key: when it was created, and its code. The code alone
 * isn't enough any more: it may be another game's by now.
 */
import type { GameInfo } from "$lib/api_client"

const KEY: RegExp = /^(\d{1,16})-(\d{6})$/

/** The key of a game in the player's list of games. */
export function archiveKey({ code, createdAt }: Pick<GameInfo, "code" | "createdAt">): string {
  return `${Number.isInteger(createdAt) ? createdAt : 0}-${code}`
}

/** The code that the game with this key had. */
export function codeOfKey(key: string): string | undefined {
  return KEY.exec(key)?.[2]
}

/**
 * The page of an archived game. Its address has the key in another form: the page can be open on a
 * streamer's screen, where the game's code must not be read.
 */
export function historyPath(key: string): string {
  const [, createdAt, code] = KEY.exec(key) ?? []
  return code === undefined ? "/history" : `/history/${BigInt(createdAt + code).toString(36)}`
}

/** The key of the game that this address is about, or undefined if it's about none. */
export function keyFromHistoryPath(id: string): string | undefined {
  if (!/^[0-9a-z]{1,16}$/.test(id)) return undefined
  const digits: string = [...id]
    .reduce((sum, digit) => sum * 36n + BigInt(parseInt(digit, 36)), 0n)
    .toString()
    .padStart(7, "0")
  const key: string = `${digits.slice(0, -6)}-${digits.slice(-6)}`
  return KEY.test(key) ? key : undefined
}
