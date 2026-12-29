import { readable, type Readable, type Writable, writable } from "svelte/store"

/** The reactions that a player can send, in the order of their panel. */
// eslint-disable-next-line @typescript-eslint/typedef -- the type ReactionName comes from it
export const REACTIONS = [
  { name: "trust-me", words: "Trust me" },
  { name: "liar", words: "Liar!" },
  { name: "not-me", words: "Not me!" },
  { name: "no-choice", words: "I had no choice!" },
  { name: "hmm", words: "Hmm…" },
  { name: "bravo", words: "Bravo" },
  { name: "what", words: "What?!" },
  { name: "hurry-up", words: "Hurry up!" },
] as const

export type ReactionName = (typeof REACTIONS)[number]["name"]

/** Which ones a player may send now, as the server says in their view. The database checks it too. */
export type AllowedReactions = "all" | "executed"

const OF_THE_DEAD: readonly ReactionName[] = ["bravo", "what"]

/** How long a reaction shows. The player can't send another one before. */
export const REACTION_MS: number = 2300
/** Between two reactions of the same player, so that the first one is off the page. */
const PAUSE_MS: number = 50

export interface ShownReaction {
  readonly id: number
  readonly playerId: string
  readonly name: ReactionName
  /** When it appeared, on the clock of performance.now(). It may have to go on in another place. */
  readonly since: number
  /** Where it goes between the boards, when the players aren't on the screen. */
  readonly lane: Lane
}

/** The three places between the boards. */
export type Lane = "left" | "right" | "middle"
const LANES: readonly Lane[] = ["left", "right", "middle"]

export interface Reactions {
  /** Those on the screen now, one per player at most, from the oldest to the newest. */
  readonly shown: Readable<readonly ShownReaction[]>
  /** Whether one that is sent now would reach the others now. */
  readonly isOnline: Readable<boolean>
  readonly send: (name: ReactionName) => void
}

export const NO_REACTIONS: Reactions = {
  shown: readable([]),
  isOnline: readable(false),
  send: () => undefined,
}

export function allowedReactions(allowed: AllowedReactions): (typeof REACTIONS)[number][] {
  return REACTIONS.filter(({ name }) => allowed === "all" || OF_THE_DEAD.includes(name))
}

/** A newer version of the app may send one that this version doesn't know. */
export function isReactionName(name: unknown): name is ReactionName {
  return REACTIONS.some((reaction) => reaction.name === name)
}

/** The first free place between the boards, or else the one of the oldest reaction. */
export function laneFor(shown: readonly ShownReaction[]): Lane {
  const taken: Lane[] = shown.map(({ lane }) => lane)
  // Several in the same place: only the newest shows there
  const oldest: ShownReaction | undefined = shown.find(
    ({ lane }, index) => !taken.slice(index + 1).includes(lane),
  )
  return LANES.find((lane) => !taken.includes(lane)) ?? oldest?.lane ?? "left"
}

/** Those that show between the boards: a fourth one takes the place of the oldest. */
export function betweenBoards(shown: readonly ShownReaction[]): ShownReaction[] {
  return shown.filter(({ lane }, index) => !shown.slice(index + 1).some((r) => r.lane === lane))
}

export interface ReactionStage {
  readonly shown: Readable<readonly ShownReaction[]>
  readonly show: (playerId: string, name: ReactionName) => void
  readonly isShowing: (playerId: string) => boolean
  /** Takes it off before its time, or everybody's without a player. */
  readonly remove: (playerId?: string) => void
}

/** Keeps each reaction on the screen for as long as it lasts. `ownId`: this player's own have their own place. */
export function reactionStage(ownId: () => string | undefined): ReactionStage {
  const shown: Writable<readonly ShownReaction[]> = writable([])
  let current: readonly ShownReaction[] = []
  const timers: Map<string, ReturnType<typeof setTimeout>[]> = new Map()
  let lastId: number = 0

  function set(reactions: readonly ShownReaction[]) {
    current = reactions
    shown.set(reactions)
  }

  function remove(playerId?: string) {
    for (const [id, ids] of timers) {
      if (playerId !== undefined && id !== playerId) continue
      ids.forEach(clearTimeout)
      timers.delete(id)
    }
    set(playerId === undefined ? [] : current.filter((r) => r.playerId !== playerId))
  }

  function later(playerId: string, ms: number, callback: () => void) {
    timers.set(playerId, [...(timers.get(playerId) ?? []), setTimeout(callback, ms)])
  }

  function show(playerId: string, name: ReactionName) {
    const before: ShownReaction | undefined = current.find((r) => r.playerId === playerId)
    if (before !== undefined) {
      // It arrived a little faster than the last one, which first ends
      const left: number = before.since + REACTION_MS - performance.now()
      later(playerId, Math.max(0, left) + PAUSE_MS, () => show(playerId, name))
      return
    }
    const others: ShownReaction[] = current.filter((r) => r.playerId !== ownId())
    set([
      ...current,
      { id: ++lastId, playerId, name, since: performance.now(), lane: laneFor(others) },
    ])
    const id: number = lastId
    later(playerId, REACTION_MS, () => set(current.filter((r) => r.id !== id)))
  }

  return {
    shown,
    show,
    isShowing: (playerId) => current.some((r) => r.playerId === playerId),
    remove,
  }
}
