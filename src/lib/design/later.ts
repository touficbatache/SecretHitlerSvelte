/**
 * The parts of the new look that src/routes/+layout.svelte and src/hooks.client.ts can need. SvelteKit
 * links the styles of whatever they import from index.html, for everybody, even with import(). It only looks one
 * import() further: behind this file, only the players who have the new look download them.
 */
import type { ComponentType } from "svelte"

export function loadStyles(): Promise<unknown> {
  return import("$lib/design/new_look.css")
}

export async function loadNickname(): Promise<ComponentType> {
  return (await import("$lib/design/screens/Nickname.svelte")).default
}

/** Shows the loading screen if it is needed. Resolves once the page can be seen. */
export async function openApp(): Promise<void> {
  await (await import("$lib/design/open_app")).openApp()
}
