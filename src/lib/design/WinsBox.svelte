<script context="module" lang="ts">
  /** Each one on the page needs its own ids inside its SVG. */
  let count: number = 0
</script>

<script lang="ts">
  /**
   * The player's wins at the top of the home page: the nickname, the ribbon of the two teams around
   * it, and the medal with the total. It opens My account.
   *
   * It is drawn for the width it has (see wins_art.ts): give the element around it a width, or `width`.
   * --unit is the size of 1 px of the drawing: var(--u) in the layout for computers.
   */
  import grain from "$lib/design/art/grain.webp"
  import dove from "$lib/design/art/wins-dove.webp"
  import skull from "$lib/design/art/wins-skull.webp"
  import { room } from "$lib/design/room"
  import Shimmer from "$lib/design/Shimmer.svelte"
  import { drawWinsBox, type Place, type WinsBoxDrawing } from "$lib/design/wins_art"
  import type { Wins } from "$lib/wins"

  export let name: string
  /** Undefined while they aren't known: the numbers are then left out. */
  export let wins: Wins | undefined
  /** Their place shimmers meanwhile. */
  export let isLoading: boolean = false
  export let size: "phone" | "desktop" = "phone"
  /** In units. Without it, the box takes all the width around it. */
  export let width: number | undefined = undefined

  const SMALLEST: Record<typeof size, number> = { phone: 130, desktop: 200 }

  const id: string = `wins-${count++}`
  let available: number = 0
  $: total = wins && wins.liberal + wins.fascist
  $: digits = String(Math.max(wins?.liberal ?? 0, wins?.fascist ?? 0)).length
  $: isWide = drawnWidth >= 190

  let drawnWidth: number
  $: drawnWidth = Math.round(Math.max(SMALLEST[size], width ?? available))
  let drawing: WinsBoxDrawing
  $: drawing = drawWinsBox({ width: drawnWidth, size, id, grain })

  /** The numbers get smaller when they have more digits. */
  $: numbers =
    size === "desktop"
      ? [31, 30, 24][digits - 1] ?? 20
      : isWide
      ? [21.5, 21, 18.5][digits - 1] ?? 15
      : [17.5, 16, 12.5][digits - 1] ?? 10
  $: totalSize = (size === "desktop" ? 24 : 19.5) * ((total ?? 0) > 99 ? 0.78 : 1)

  $: label =
    wins === undefined
      ? name
      : `${name}, ${total} ${total === 1 ? "win" : "wins"}: ${wins.liberal} as liberal, ${
          wins.fascist
        } as fascist`

  const units: (value: number) => string = (value) => `calc(${value} * var(--unit, 1px))`
  const at: (place: Place) => string = ({ left, top, width: wide, height }) =>
    `left: ${units(left)}; top: ${units(top)}; width: ${units(wide)}; height: ${units(height)}`
</script>

<div
  class="room"
  style:width={width === undefined ? null : units(width)}
  use:room={(wide) => (available = wide)}
>
  <button
    aria-label="{label}. Open your account"
    class="wins"
    class:wins-desktop={size === "desktop"}
    class:is-tight={digits > 2 && !isWide}
    class:is-wide={isWide}
    on:click
    style:height={units(drawing.height)}
    style:width={units(drawing.width)}
    type="button"
  >
    <!-- Only our own drawing: the nickname is not in it -->
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    <span aria-hidden="true" class="art">{@html drawing.svg}</span>
    <span class="nick" dir="auto" style={at(drawing.name)}>{name}</span>
    <span class="count" style="{at(drawing.liberal)}; font-size: {units(numbers)}">
      <img
        alt=""
        height="100"
        src={dove}
        width="94"
      />{#if wins !== undefined}{wins.liberal}{:else if isLoading}<Shimmer />{/if}
    </span>
    <span class="count" style="{at(drawing.fascist)}; font-size: {units(numbers)}">
      <img
        alt=""
        height="100"
        src={skull}
        width="78"
      />{#if wins !== undefined}{wins.fascist}{:else if isLoading}<Shimmer />{/if}
    </span>
    <span
      class="medal"
      style="left: {units(drawing.medal.x)}; top: {units(drawing.medal.y - 1.9)}; font-size: {units(
        totalSize,
      )}"
    >
      {#if total !== undefined}{total}{:else if isLoading}<Shimmer />{/if}<small
        >{total === 1 ? "win" : "wins"}</small
      >
    </span>
  </button>
</div>

<style>
  .room {
    width: 100%;
  }
  .wins {
    position: relative;
    display: block;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .wins:hover {
    filter: brightness(1.07);
  }
  .wins:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
  .art {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .art > :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
    max-width: none;
  }
  .nick,
  .count,
  .medal {
    position: absolute;
    white-space: nowrap;
  }
  .nick {
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--black);
    font-family: "New Look Title", serif;
    font-size: calc(17.5 * var(--unit, 1px));
    line-height: 1.3;
    text-align: left;
  }
  .is-wide .nick {
    font-size: calc(19.5 * var(--unit, 1px));
  }
  .wins-desktop .nick {
    font-size: calc(26 * var(--unit, 1px));
  }
  .count {
    --icon: 16.5;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: calc(5 * var(--unit, 1px));
    font-family: "New Look Text", sans-serif;
    line-height: 1;
  }
  .is-tight .count {
    --icon: 12.5;
    gap: calc(2 * var(--unit, 1px));
  }
  .is-wide .count {
    --icon: 19;
    gap: calc(8 * var(--unit, 1px));
  }
  .wins-desktop .count {
    --icon: 31;
    gap: calc(10 * var(--unit, 1px));
  }
  .count > img {
    flex: none;
    width: auto;
    height: calc(var(--icon) * var(--unit, 1px));
  }
  .medal {
    display: grid;
    justify-items: center;
    transform: translate(-50%, -50%);
    color: #2a1a06;
    font-family: "New Look Title", serif;
    line-height: 0.86;
  }
  .medal > small {
    font-size: 0.55em;
    line-height: 0.95;
  }
</style>
