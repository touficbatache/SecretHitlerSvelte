import { type Writable, writable } from "svelte/store"

import type { PieceId } from "$lib/design/catalogue"

/** The variants each tile doesn't show yet. */
export const todo: Writable<Partial<Record<PieceId, readonly string[]>>> = writable({})

/** The key of the function a Variant calls to tell its tile which variants it shows. */
export const SHOW_VARIANTS: string = "design-tile"

export type ShowVariants = (names: readonly string[]) => void

/** A group's place in the page: "#buttons-and-fields". */
export function anchor(group: string): string {
  return group.toLowerCase().replace(/ /g, "-")
}
