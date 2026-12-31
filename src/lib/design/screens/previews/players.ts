import type { Player } from "$lib/player"

/**
 * The players that the address asks for: ?players=ann:liberal_3,bob:hitler, "you" first, with their
 * characters (see characters.ts). Empty if it only says how many, or nothing.
 */
export function askedPlayers(
  query: URLSearchParams,
): (readonly [name: string, picture?: string])[] {
  const asked: string = query.get("players") ?? ""
  if (/^\d*$/.test(asked)) return []
  return asked.split(",").map((player) => {
    const [name, picture]: string[] = player.split(":")
    return [name, picture]
  })
}

/** A made-up player for the previews. The picture says the role. */
export function somebody(name: string, picture: string, more: Partial<Player> = {}): Player {
  const isLiberal: boolean = picture.startsWith("liberal")
  return {
    id: name,
    assetReference: picture,
    name,
    role: isLiberal ? "liberal" : picture === "hitler" ? "hitler" : "fascist",
    membership: isLiberal ? "liberal" : "fascist",
    self: false,
    isConnected: true,
    isExecuted: false,
    isInvestigated: false,
    isPresident: false,
    isChancellor: false,
    isPreviousChancellor: false,
    vote: () => undefined,
    ...more,
  }
}
