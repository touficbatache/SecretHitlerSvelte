// OLD LOOK: only the old look uses this file (see docs/old-look.md)
/** The Tailwind classes that draw a role's picture as a background. */
interface RoleArt {
  /** The round picture of the character. */
  readonly portrait: string
  /** The secret role card. */
  readonly card: string
}

/**
 * Every picture a player can get, by its name in the game's data. The class names must be written
 * in full: Tailwind reads them from this file, so one put together from pieces would have no style
 * in the production build.
 */
const ROLE_ART: { readonly [picture: string]: RoleArt | undefined } = {
  fascist_frog: { portrait: "bg-player-fascist-frog", card: "bg-card-role-fascist-frog" },
  fascist_lizard: { portrait: "bg-player-fascist-lizard", card: "bg-card-role-fascist-lizard" },
  fascist_snake: { portrait: "bg-player-fascist-snake", card: "bg-card-role-fascist-snake" },
  hitler: { portrait: "bg-player-hitler", card: "bg-card-role-hitler" },
  liberal_1: { portrait: "bg-player-liberal-1", card: "bg-card-role-liberal-1" },
  liberal_2: { portrait: "bg-player-liberal-2", card: "bg-card-role-liberal-2" },
  liberal_3: { portrait: "bg-player-liberal-3", card: "bg-card-role-liberal-3" },
  liberal_4: { portrait: "bg-player-liberal-4", card: "bg-card-role-liberal-4" },
  liberal_5: { portrait: "bg-player-liberal-5", card: "bg-card-role-liberal-5" },
  liberal_6: { portrait: "bg-player-liberal-6", card: "bg-card-role-liberal-6" },
}

/** The class for a character's round picture, or "" when this player may not know it. */
export function portraitClass(picture: string | undefined): string {
  return ROLE_ART[picture ?? ""]?.portrait ?? ""
}

/** The class for a character's role card, or "" when this player may not know it. */
export function roleCardClass(picture: string | undefined): string {
  return ROLE_ART[picture ?? ""]?.card ?? ""
}
