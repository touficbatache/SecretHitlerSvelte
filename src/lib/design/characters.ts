import portraitFascistFrog from "$lib/design/art/portrait-fascist-frog.webp"
import portraitFascistLizard from "$lib/design/art/portrait-fascist-lizard.webp"
import portraitFascistSnake from "$lib/design/art/portrait-fascist-snake.webp"
import portraitHitler from "$lib/design/art/portrait-hitler.webp"
import portraitLiberal1 from "$lib/design/art/portrait-liberal-1.webp"
import portraitLiberal2 from "$lib/design/art/portrait-liberal-2.webp"
import portraitLiberal3 from "$lib/design/art/portrait-liberal-3.webp"
import portraitLiberal4 from "$lib/design/art/portrait-liberal-4.webp"
import portraitLiberal5 from "$lib/design/art/portrait-liberal-5.webp"
import portraitLiberal6 from "$lib/design/art/portrait-liberal-6.webp"
import roleFascistFrog from "$lib/design/art/role-fascist-frog.webp"
import roleFascistLizard from "$lib/design/art/role-fascist-lizard.webp"
import roleFascistSnake from "$lib/design/art/role-fascist-snake.webp"
import roleHitler from "$lib/design/art/role-hitler.webp"
import roleLiberal1 from "$lib/design/art/role-liberal-1.webp"
import roleLiberal2 from "$lib/design/art/role-liberal-2.webp"
import roleLiberal3 from "$lib/design/art/role-liberal-3.webp"
import roleLiberal4 from "$lib/design/art/role-liberal-4.webp"
import roleLiberal5 from "$lib/design/art/role-liberal-5.webp"
import roleLiberal6 from "$lib/design/art/role-liberal-6.webp"

/** The two drawings of a character: the round portrait and the picture on the secret role card. */
interface CharacterArt {
  readonly portrait: string
  readonly role: string
}

/** Every character a player can get, by its name in the game's data. */
export const CHARACTERS: Readonly<Record<Character, CharacterArt>> = {
  liberal_1: { portrait: portraitLiberal1, role: roleLiberal1 },
  liberal_2: { portrait: portraitLiberal2, role: roleLiberal2 },
  liberal_3: { portrait: portraitLiberal3, role: roleLiberal3 },
  liberal_4: { portrait: portraitLiberal4, role: roleLiberal4 },
  liberal_5: { portrait: portraitLiberal5, role: roleLiberal5 },
  liberal_6: { portrait: portraitLiberal6, role: roleLiberal6 },
  fascist_frog: { portrait: portraitFascistFrog, role: roleFascistFrog },
  fascist_lizard: { portrait: portraitFascistLizard, role: roleFascistLizard },
  fascist_snake: { portrait: portraitFascistSnake, role: roleFascistSnake },
  hitler: { portrait: portraitHitler, role: roleHitler },
}

export type Character =
  | "liberal_1"
  | "liberal_2"
  | "liberal_3"
  | "liberal_4"
  | "liberal_5"
  | "liberal_6"
  | "fascist_frog"
  | "fascist_lizard"
  | "fascist_snake"
  | "hitler"

/** What the role card says: Hitler is a fascist, but has his own name. */
export function roleName(character: Character): "Liberal" | "Fascist" | "Hitler" {
  if (character === "hitler") return "Hitler"
  return teamOf(character) === "liberal" ? "Liberal" : "Fascist"
}

export function teamOf(character: Character): "liberal" | "fascist" {
  return character.startsWith("liberal") ? "liberal" : "fascist"
}
