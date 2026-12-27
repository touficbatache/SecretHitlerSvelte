/**
 * Cards that travel between a pile and their place. The browser moves them, so neither the pile nor
 * the cards need to know about each other. They take TurningCard's elements.
 */

/** For one card, as in PolicyRow.svelte. */
export const CARD_MS: number = 420

const EASING: string = "cubic-bezier(0.3, 0, 0.2, 1)"

function isStill(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches
}

/** The same list of functions at both ends: the browser then moves each of them on its own. */
function place(x: number, y: number, scale: number, turn: number): string {
  return `translate(${x}px, ${y}px) scale(${scale}) perspective(900px) rotateY(${turn}deg)`
}

/** Face down on the pile, at the size of its cards. */
function onPile(card: HTMLElement, pile: HTMLElement): string {
  const from: DOMRect = card.getBoundingClientRect()
  const to: DOMRect = pile.getBoundingClientRect()
  return place(
    to.left + to.width / 2 - from.left - from.width / 2,
    to.top + to.height / 2 - from.top - from.height / 2,
    to.width / from.width,
    180,
  )
}

/**
 * Deals cards that are already in their place on the page: each one leaves the pile and turns over
 * on its way, the first one first. Resolves once they are all there.
 */
export async function deal(cards: readonly HTMLElement[], pile: HTMLElement): Promise<void> {
  if (isStill()) return
  const moves: Animation[] = cards.map((card, index) => {
    // Those still on the pile lie under the one that leaves
    const zIndex: number = cards.length - index
    return card.animate(
      [
        { transform: onPile(card, pile), zIndex },
        { transform: place(0, 0, 1, 0), zIndex },
      ],
      { delay: index * CARD_MS, duration: CARD_MS, easing: EASING, fill: "backwards" },
    )
  })
  await Promise.all(moves.map((move) => move.finished))
}

/** The same without a pile in sight: cards already in their place turn over, the first one first. */
export function turnOver(cards: readonly HTMLElement[]): void {
  if (isStill()) return
  cards.forEach((card, index) => {
    card.animate([{ transform: place(0, 0, 1, 180) }, { transform: place(0, 0, 1, 0) }], {
      delay: index * CARD_MS,
      duration: CARD_MS,
      easing: EASING,
      fill: "backwards",
    })
  })
}

/** Sends a card to the pile, face down. Resolves once it lies there: then take it off the page. */
export async function discard(card: HTMLElement, pile: HTMLElement): Promise<void> {
  if (isStill()) return
  await card.animate(
    [
      { transform: place(0, 0, 1, 0), zIndex: 1 },
      { transform: onPile(card, pile), zIndex: 1 },
    ],
    { duration: CARD_MS, easing: EASING, fill: "forwards" },
  ).finished
}

/**
 * The same for a card that may leave the page meanwhile, because the game moves on: a copy of it
 * flies over the table.
 */
export function flyToPile(card: HTMLElement, pile: HTMLElement): void {
  const table: HTMLElement | null = card.closest("main")
  if (isStill() || table === null) return
  const from: DOMRect = card.getBoundingClientRect()
  const around: DOMRect = table.getBoundingClientRect()
  const copy: HTMLElement = card.cloneNode(true) as HTMLElement
  copy.setAttribute("aria-hidden", "true")
  Object.assign(copy.style, {
    position: "absolute",
    left: `${from.left - around.left}px`,
    top: `${from.top - around.top}px`,
    zIndex: "50",
    pointerEvents: "none",
  })
  // The width of the card is a length of the bar, which the copy is no longer in
  copy.style.setProperty("--C", `${from.width}px`)
  table.append(copy)
  discard(copy, pile)
    .catch(() => undefined)
    .finally(() => copy.remove())
}
