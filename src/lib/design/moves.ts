import { type CardMoves, cardThatLeaves } from "$lib/design/card_moves"
import { ARRIVE, isStill, MOVE, wait } from "$lib/design/easing"
import type { Policy } from "$lib/game_data"

/**
 * Cards that travel between a pile and their place. The browser moves them, so neither the pile nor
 * the cards need to know about each other. They take TurningCard's elements.
 */

/** For one card, as in PolicyRow.svelte. */
export const CARD_MS: number = 420

/** The same list of functions at both ends: the browser then moves each of them on its own. */
function place(x: number, y: number, scale: number, turn: number): string {
  return `translate(${x}px, ${y}px) scale(${scale}) perspective(900px) rotateY(${turn}deg)`
}

/** Where a card has to go to lie on something else, at its size. */
function wayTo(card: HTMLElement, to: DOMRect): { x: number; y: number; scale: number } {
  const from: DOMRect = card.getBoundingClientRect()
  return {
    x: to.left + to.width / 2 - from.left - from.width / 2,
    y: to.top + to.height / 2 - from.top - from.height / 2,
    scale: to.width / from.width,
  }
}

/** Face down on the pile, at the size of its cards. */
function onPile(card: HTMLElement, pile: HTMLElement): string {
  const { x, y, scale } = wayTo(card, pile.getBoundingClientRect())
  return place(x, y, scale, 180)
}

/** Once it is there. A browser that stops moving things, as in a hidden tab, must not hold the game. */
function landed(move: Animation, ms: number): Promise<unknown> {
  return Promise.race([move.finished.catch(() => undefined), wait(ms + 250)])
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
      { delay: index * CARD_MS, duration: CARD_MS, easing: MOVE, fill: "backwards" },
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
      easing: MOVE,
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
    { duration: CARD_MS, easing: MOVE, fill: "forwards" },
  ).finished
}

/** Puts cards back on the pile, face down, the last one first: the opposite of `deal`. */
export async function putBack(cards: readonly HTMLElement[], pile: HTMLElement): Promise<void> {
  if (isStill()) return
  await Promise.all(
    cards.map((card, index) => {
      const delay: number = (cards.length - 1 - index) * (CARD_MS / 2)
      const move: Animation = card.animate(
        [
          { transform: place(0, 0, 1, 0), zIndex: 1 },
          { transform: onPile(card, pile), zIndex: cards.length - index },
        ],
        { delay, duration: CARD_MS, easing: MOVE, fill: "forwards" },
      )
      return landed(move, delay + CARD_MS)
    }),
  )
}

/* ---------- over the table ---------- */
/* A card whose place may leave the page meanwhile, because the game moves on: a copy of it flies over
   the table, and lies where it lands until `sweep`, once the pile or the board has its own */

const copies: Set<HTMLElement> = new Set()
/** The card that this player discards is on its way: they see it leave before the server answers. */
let ownFlight: Promise<unknown> | undefined

function copyOf(card: HTMLElement, table: HTMLElement): HTMLElement {
  const from: DOMRect = card.getBoundingClientRect()
  const around: DOMRect = table.getBoundingClientRect()
  const copy: HTMLElement = card.cloneNode(true) as HTMLElement
  copy.setAttribute("aria-hidden", "true")
  copy.classList.add("flying")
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
  copies.add(copy)
  return copy
}

/** Takes the cards that have landed off the table. */
export function sweep(): void {
  copies.forEach((copy) => copy.remove())
  copies.clear()
  ownFlight = undefined
}

async function fly(card: HTMLElement, pile: HTMLElement): Promise<void> {
  const table: HTMLElement | null = card.closest("main")
  if (isStill() || table === null) return
  const copy: HTMLElement = copyOf(card, table)
  const move: Animation = copy.animate(
    [{ transform: place(0, 0, 1, 0) }, { transform: onPile(copy, pile) }],
    { duration: CARD_MS, easing: MOVE, fill: "forwards" },
  )
  await landed(move, CARD_MS)
}

/** The card that this player discards. `playMoves` waits for it. */
export function flyToPile(card: HTMLElement, pile: HTMLElement): void {
  ownFlight = fly(card, pile)
}

/** For the card that goes to the board: it is also the longest way. */
const ENACT_MS: number = 620

/** Sends a card to its space on the board. It turns over on its way if it was face down. */
export async function flyToBoard(card: HTMLElement, board: HTMLElement, policy: Policy) {
  const table: HTMLElement | null = card.closest("main")
  if (isStill() || table === null) return
  // The next space is where one more card would be
  const next: HTMLElement = document.createElement("i")
  next.style.visibility = "hidden"
  board.append(next)
  const space: DOMRect = next.getBoundingClientRect()
  next.remove()

  const copy: HTMLElement = copyOf(card, table)
  const hidden: Element | null = copy.querySelector("span:first-child > .policy-back")
  hidden?.classList.replace("policy-back", `policy-${policy}`)
  const turn: number = hidden === null ? 0 : 180
  const { x, y, scale } = wayTo(copy, space)
  const move: Animation = copy.animate(
    [
      { transform: place(0, 0, 1, turn) },
      { transform: place(x * 0.45, y * 0.45, (1 + scale) * 0.6, turn * 0.4) },
      { transform: place(x, y, scale, 0) },
    ],
    { duration: ENACT_MS, easing: MOVE, fill: "forwards" },
  )
  await landed(move, ENACT_MS)
}

/** How long the policy stays in sight, face up. */
const READ_MS: number = 500

/**
 * After 3 failed governments: the top policy leaves the pile, turns over for everybody to read it, then
 * goes to its board. The card is already in the place where it is read.
 */
export async function enactTopPolicy(
  card: HTMLElement,
  from: DOMRect,
  board: HTMLElement,
  policy: Policy,
): Promise<void> {
  const { x, y, scale } = wayTo(card, from)
  const comes: Animation = card.animate(
    [{ transform: place(x, y, scale, 180) }, { transform: place(0, 0, 1, 0) }],
    { duration: ENACT_MS, easing: ARRIVE },
  )
  card.style.visibility = "visible"
  await landed(comes, ENACT_MS)
  await wait(READ_MS)
  const flight: Promise<void> = flyToBoard(card, board, policy)
  card.style.visibility = "hidden"
  await flight
}

/**
 * Plays what the government did with its cards, on the table as it was before. The discarded ones go
 * first, then the enacted one. Answers whether a card was put on the board.
 */
export async function playMoves(moves: CardMoves): Promise<boolean> {
  const pile: HTMLElement | null = document.querySelector('main [data-pile="Discard"]')
  const table: HTMLElement | null | undefined = pile?.closest("main")
  if (pile === null || !table || isStill()) return false

  const inHand: HTMLElement[] = [
    ...table.querySelectorAll<HTMLElement>("ol.hand > li:not(.flown) .turning"),
  ]

  function faceOf(card: HTMLElement): Policy | undefined {
    if (card.querySelector(".policy-liberal") !== null) return "liberal"
    return card.querySelector(".policy-fascist") === null ? undefined : "fascist"
  }

  /** Its place stays empty. */
  function take(card: HTMLElement): HTMLElement {
    inHand.splice(inHand.indexOf(card), 1)
    return card
  }

  const flights: Promise<unknown>[] = ownFlight === undefined ? [] : [ownFlight]
  while (flights.length < moves.discards && inHand.length > 0) {
    const index: number | undefined = cardThatLeaves(inHand.map(faceOf), {
      ...moves,
      discards: moves.discards - flights.length,
    })
    if (index === undefined) return false
    // Two of them don't leave together
    if (flights.length > 0) await wait(CARD_MS / 2)
    const card: HTMLElement = take(inHand[index])
    flights.push(fly(card, pile))
    card.style.visibility = "hidden"
  }
  await Promise.all(flights)

  const board: HTMLElement | null = table.querySelector(`[data-board="${moves.enacted}"]`)
  if (moves.enacted === undefined || board === null || inHand.length === 0) return false
  const card: HTMLElement = take(inHand[0])
  const flight: Promise<void> = flyToBoard(card, board, moves.enacted)
  card.style.visibility = "hidden"
  await flight
  return true
}
