import type { GameData, Policy } from "$lib/game_data"

/** The policies that leave the hand of the government from one state of the game to the next. */
export interface CardMoves {
  discards: number
  enacted?: Policy
}

/** Undefined when no card moves, or when it can't be told: this screen missed some states. */
export function cardMoves(
  before: GameData | undefined,
  after: GameData | undefined,
): CardMoves | undefined {
  if (before?.place !== "live" || after?.place !== "live") return undefined
  if (after.rev !== before.rev + 1) return undefined

  const enacted: Policy | undefined = (["liberal", "fascist"] as const).find(
    (policy) => (after.policies.board?.[policy] ?? 0) > (before.policies.board?.[policy] ?? 0),
  )
  switch (before.subStatus) {
    case "legislativeSession_presidentDiscardingPolicy":
      return after.subStatus === "legislativeSession_chancellorDiscardingPolicy"
        ? { discards: 1 }
        : undefined
    case "legislativeSession_chancellorDiscardingPolicy":
      return enacted === undefined ? undefined : { discards: 1, enacted }
    case "legislativeSession_chancellorSeekingVeto":
      // Refused: the Chancellor keeps both. The game can also end because somebody left
      return after.subStatus === "legislativeSession_chancellorDiscardingPolicy" ||
        (after.status === "gameEnded" && enacted === undefined)
        ? undefined
        : { discards: 2 }
    default:
      return undefined
  }
}

/**
 * Which card of a hand is seen leaving, for a player who didn't discard it. The faces are undefined for
 * those who only see backs: it is then a random one, so that nobody learns anything from its place.
 * Undefined when they see the faces and can't know which one went.
 */
export function cardThatLeaves(
  faces: readonly (Policy | undefined)[],
  { discards, enacted }: CardMoves,
  random: () => number = Math.random,
): number | undefined {
  const isKnown: boolean = faces.some((face) => face !== undefined)
  if (isKnown && enacted === undefined && discards < faces.length) return undefined
  const all: number[] = faces.map((_, index) => index)
  const others: number[] = isKnown ? all.filter((index) => faces[index] !== enacted) : all
  const choice: number[] = others.length > 0 ? others : all
  return choice[Math.floor(random() * choice.length)]
}
