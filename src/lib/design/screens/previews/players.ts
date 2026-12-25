import type { Player } from "$lib/player"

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
