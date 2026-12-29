import { get, type Readable, type Writable, writable } from "svelte/store"

import * as ApiClient from "$lib/api_client"
import type { PlayerRecordApiResponse, StatsApiResponse } from "$lib/api_client"
import type { PlayerRecord, Stats } from "$lib/stats"

export interface PlayerStats {
  /** Whose they are. */
  uid?: string
  /** Undefined until they have loaded once. */
  stats?: Stats
  /** The records of the other players opened so far, by id. "failed" for one that didn't load. */
  records: Readonly<Record<string, PlayerRecord | "failed" | undefined>>
  isFailed: boolean
}

const store: Writable<PlayerStats> = writable({ records: {}, isFailed: false })

/** The statistics of the player signed in, once loadStats has run. */
export const playerStats: Readable<PlayerStats> = store

/**
 * Loads the statistics. Those from before stay on the screen meanwhile, unless they are another
 * account's.
 */
export async function loadStats(uid: string): Promise<void> {
  store.update(({ uid: before, stats }) => ({
    uid,
    stats: before === uid ? stats : undefined,
    // The other players may have finished a game too
    records: {},
    isFailed: false,
  }))
  const { success }: StatsApiResponse = await ApiClient.getStats()
  // Unless another player signed in meanwhile
  store.update((now) =>
    now.uid !== uid
      ? now
      : { ...now, stats: success ?? now.stats, isFailed: success === undefined },
  )
}

/** Loads the record of a player that the one signed in has played with, unless it's there already. */
export async function loadRecord(playerId: string): Promise<void> {
  const { uid, records }: PlayerStats = get(store)
  if (records[playerId] !== undefined && records[playerId] !== "failed") return

  const put: (record: PlayerRecord | "failed" | undefined) => void = (record) =>
    store.update((now) =>
      now.uid !== uid ? now : { ...now, records: { ...now.records, [playerId]: record } },
    )
  put(undefined)
  const { success }: PlayerRecordApiResponse = await ApiClient.getPlayerStats(playerId)
  put(success?.record ?? "failed")
}
