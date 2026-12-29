// OLD LOOK: only the old look uses this file (see docs/old-look.md)
import type { IconifyIcon } from "@iconify/svelte"

import drawing from "$lib/design/art/icons/public.svg?raw"

/**
 * The icon of a public game in the old look: the new look's drawing, for Iconify's <Icon>. It's made
 * of lines, so a button outlines it with a wider line (see --icon-outline in PlayfulButton).
 */
export const PUBLIC_ICON: IconifyIcon = {
  body: `<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" style="stroke-width: calc(2.6px + var(--icon-outline, 0px))">${drawing.replace(
    /<\/?svg[^>]*>/g,
    "",
  )}</g>`,
  // Without the empty edges of the drawing
  left: 2,
  top: 2.7,
  width: 20,
  height: 20,
}
