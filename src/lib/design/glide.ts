import { ARRIVE, isStill, MOVE, STEP_MS } from "$lib/design/easing"

/**
 * Takes the table from one step of the game to the next without a jump. What is on both, and has
 * `data-glide`, goes from its old place to the new one. What is new in the panels comes in.
 * The page itself changes at once: only what is seen takes its time.
 */
export interface Places {
  readonly pieces: ReadonlyMap<HTMLElement, DOMRect>
  readonly contents: ReadonlySet<Element>
  /** Where the panel at the bottom of a phone starts. */
  readonly edge: number | undefined
}

const gliding: WeakMap<HTMLElement, Animation> = new WeakMap()

/** What can come in: everything in the panels, which keep their colour, and what isn't always there. */
function contentsOf(table: HTMLElement): Element[] {
  return [
    ...table.querySelectorAll(
      ":scope > .top > *, :scope > .own > *, :scope > .bar > * > *, .stack > .teams > *, .stack > .alert",
    ),
  ]
}

function panelOf(table: HTMLElement): HTMLElement | null {
  return table.classList.contains("wide")
    ? null
    : table.querySelector<HTMLElement>(":scope > .bar.on, :scope > .own.strip")
}

/** Before the step changes. A piece that is still on its way starts again from where it is. */
export function remember(table: HTMLElement): Places {
  const pieces: Map<HTMLElement, DOMRect> = new Map()
  for (const piece of table.querySelectorAll<HTMLElement>("[data-glide]")) {
    pieces.set(piece, piece.getBoundingClientRect())
  }
  return {
    pieces,
    contents: new Set(contentsOf(table)),
    edge: panelOf(table)?.getBoundingClientRect().top,
  }
}

/** Once the page has changed, before it is drawn. */
export function glide(table: HTMLElement, { pieces, contents, edge }: Places): void {
  if (isStill()) return
  const timing: KeyframeAnimationOptions = { duration: STEP_MS, easing: MOVE }

  for (const [piece] of pieces) gliding.get(piece)?.cancel()
  // All the places first, then the movements: the browser only has to lay the page out once
  const moves: [HTMLElement, string][] = []
  for (const [piece, from] of pieces) {
    if (!piece.isConnected) continue
    const to: DOMRect = piece.getBoundingClientRect()
    const way: string | undefined = wayFrom(from, to)
    if (way !== undefined) moves.push([piece, way])
  }
  const panel: HTMLElement | null = panelOf(table)
  const grows: number =
    panel === null || edge === undefined ? 0 : edge - panel.getBoundingClientRect().top

  for (const [piece, way] of moves) {
    gliding.set(piece, piece.animate([{ transform: way }, { transform: "none" }], timing))
  }
  if (grows > 1) {
    panel?.animate(
      [{ clipPath: `inset(${grows}px -99px -99px)` }, { clipPath: "inset(-99px -99px -99px)" }],
      timing,
    )
  }
  for (const element of contentsOf(table)) {
    if (contents.has(element)) continue
    element.animate([{ opacity: 0 }, {}], { duration: STEP_MS, easing: ARRIVE })
  }
}

/** Undefined when it stays where it is. Something that changed shape isn't stretched, only moved. */
export function wayFrom(
  from: Pick<DOMRect, "height" | "left" | "top" | "width">,
  to: Pick<DOMRect, "height" | "left" | "top" | "width">,
): string | undefined {
  const scale: number = to.width > 0 && from.width > 0 ? from.width / to.width : 1
  const hasSameShape: boolean = Math.abs(from.height - to.height * scale) < 2
  const size: number = hasSameShape ? scale : 1
  // Movements start from the middle of a piece
  const x: number = from.left + from.width / 2 - to.left - to.width / 2
  const y: number = from.top + from.height / 2 - to.top - to.height / 2
  if (Math.abs(x) < 1 && Math.abs(y) < 1 && Math.abs(size - 1) < 0.005) return undefined
  return `translate(${x}px, ${y}px) scale(${size})`
}
