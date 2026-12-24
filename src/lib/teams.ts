import type { Player } from "$lib/player"

/**
 * One team as the "Game info" window lists it: its pictures and nothing else.
 *
 * The window shows everyone how many players each team has, so a picture must not point to a
 * player. The copies returned here carry no name and no state: an executed or offline player
 * looks like any other, since the rules keep an executed player's party secret. They are ordered
 * by picture, which the server deals at random within a team, so the order is the same on every
 * render and for every player, and says nothing about where anyone sits.
 */
export function teamPanelPlayers(team: readonly Player[] | undefined): Player[] {
  return (team ?? [])
    .map(
      (player): Player => ({
        id: player.id,
        assetReference: player.assetReference,
        name: "",
        role: player.role,
        membership: player.membership,
        self: false,
        isConnected: true,
        isExecuted: false,
        isInvestigated: false,
        isPresident: false,
        isPreviousPresident: false,
        isChancellor: false,
        isPreviousChancellor: false,
        vote: () => undefined,
      }),
    )
    .sort((a, b) => comparePictures(a.assetReference, b.assetReference))
}

function comparePictures(a: string | undefined, b: string | undefined): number {
  const [first, second]: string[] = [a ?? "", b ?? ""]
  return first < second ? -1 : first > second ? 1 : 0
}

/**
 * The fascist team as the intro shows it to its members: Hitler first, then the viewer, then
 * the others by picture. Returns a copy, the team itself isn't reordered.
 */
export function fascistsForIntro(fascists: readonly Player[] | undefined): Player[] {
  const rank: (player: Player) => number = (player) =>
    player.role === "hitler" ? 0 : player.self ? 1 : 2
  return [...(fascists ?? [])].sort(
    (a, b) => rank(a) - rank(b) || comparePictures(a.assetReference, b.assetReference),
  )
}
