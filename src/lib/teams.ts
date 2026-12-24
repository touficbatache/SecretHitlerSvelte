import type { Player, PlayerMembership, PlayerRole } from "$lib/player"

/** The role a picture is for: "liberal_1", "fascist_frog", "hitler"... */
function roleOf(picture: string): PlayerRole {
  return picture.split("_")[0] as PlayerRole
}

function teamOf(picture: string): PlayerMembership {
  return roleOf(picture) === "liberal" ? "liberal" : "fascist"
}

/**
 * One team as the "Game info" window lists it: its pictures and nothing else.
 *
 * The window shows everyone how many players each team has, so a picture must not point to a
 * player: the server gives the pictures dealt in the game without saying whose they are, and the
 * players returned here have no name and no state. They are ordered by picture, so the order says
 * nothing either.
 */
export function teamPanelPlayers(
  pictures: readonly string[] | undefined,
  team: PlayerMembership,
): Player[] {
  return (pictures ?? [])
    .filter((picture) => teamOf(picture) === team)
    .sort()
    .map(
      (picture): Player => ({
        id: picture,
        assetReference: picture,
        name: "",
        role: roleOf(picture),
        membership: team,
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
}

/** A fascist in the intro. The name is absent when the viewer may not know who it is. */
export interface IntroFascist {
  readonly picture: string
  readonly name: string | undefined
}

/**
 * The fascist team as the intro shows it to its members: Hitler first, then the viewer, then the
 * others by picture. With 7 players or more, Hitler sees the pictures but not who has them.
 */
export function fascistsForIntro(
  pictures: readonly string[] | undefined,
  players: readonly Player[] | undefined,
): IntroFascist[] {
  const own: string | undefined = players?.find((player) => player.self)?.assetReference
  const rank: (picture: string) => number = (picture) =>
    roleOf(picture) === "hitler" ? 0 : picture === own ? 1 : 2
  return (pictures ?? [])
    .filter((picture) => teamOf(picture) === "fascist")
    .sort()
    .sort((a, b) => rank(a) - rank(b))
    .map((picture) => ({
      picture,
      name: players?.find((player) => player.assetReference === picture)?.name,
    }))
}
