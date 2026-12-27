import { getContext, setContext } from "svelte"
import { type Readable, readable, type Writable, writable } from "svelte/store"

import { nameInText } from "$lib/nickname"
import type { Player } from "$lib/player"

const KEY: string = "reconnecting"

/** The game screen keeps in it the players it waits for: the bar under the boards says so too. */
export function provideReconnecting(): Writable<readonly Player[]> {
  const players: Writable<readonly Player[]> = writable([])
  setContext(KEY, players)
  return players
}

/** Nobody outside of a game, as on the /design page. */
export function getReconnecting(): Readable<readonly Player[]> {
  return getContext<Readable<readonly Player[]> | undefined>(KEY) ?? readable([])
}

export interface ReconnectingWords {
  /** In gold. */
  readonly who: string
  readonly rest: string
}

/** Who the game waits for, over the boards. Undefined when it waits for nobody. */
export function reconnectingWords(players: readonly Player[]): ReconnectingWords | undefined {
  if (players.length === 0) return undefined
  if (players.length > 2) return { who: `${players.length} players`, rest: " are reconnecting" }
  return {
    who: players.map((player) => nameInText(player.name)).join(" and "),
    rest: players.length === 1 ? " is reconnecting" : " are reconnecting",
  }
}

/**
 * The same in the bar, which already shows a player in large: their name isn't said again. It is
 * somebody else during a veto: the bar shows the Chancellor, and the President answers.
 */
export function barReconnectingText(
  players: readonly Player[],
  actor: Player | undefined,
): string | undefined {
  if (players.length === 1 && players[0].id === actor?.id) return "Reconnecting…"
  const words: ReconnectingWords | undefined = reconnectingWords(players)
  return words === undefined ? undefined : `${words.who}${words.rest}…`
}
