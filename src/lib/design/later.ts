/**
 * The parts of the new look that src/routes/+layout.svelte can need. SvelteKit links the styles of
 * whatever the layout imports from index.html, for everybody, even with import(). It only looks one
 * import() further: behind this file, only the players who have the new look download them.
 */
import type { ComponentType } from "svelte"

export function loadStyles(): Promise<unknown> {
  return import("$lib/design/new_look.css")
}

export async function loadNickname(): Promise<ComponentType> {
  return (await import("$lib/design/screens/Nickname.svelte")).default
}
