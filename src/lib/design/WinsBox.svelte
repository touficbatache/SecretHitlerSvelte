<script context="module" lang="ts">
  /** Each one on the page needs its own ids inside its SVG. */
  let count: number = 0
</script>

<script lang="ts">
  /**
   * The player's wins at the top of the home page: the nickname, the ribbon of the two teams around
   * it, and the medal with the total. It opens My profile.
   *
   * It is drawn for the width it has (see wins_art.ts): give the element around it a width, or `width`.
   * --unit is the size of 1 px of the drawing: var(--u) in the layout for computers.
   *
   * With `falls`, it falls from above the top of the screen, like something heavy: faster and faster,
   * and its weight takes it a little too low
   * when it lands. The gold ribbon swings a little from the top of the screen, and the medal more
   * from its ring, until they are still again.
   */
  import { onMount } from "svelte"

  import grain from "$lib/design/art/grain.webp"
  import dove from "$lib/design/art/wins-dove.webp"
  import skull from "$lib/design/art/wins-skull.webp"
  import { picturesLoaded } from "$lib/design/pictures"
  import { room } from "$lib/design/room"
  import Shimmer from "$lib/design/Shimmer.svelte"
  import { drawWinsBox, type Place, type WinsBoxDrawing } from "$lib/design/wins_art"
  import { whenOpened } from "$lib/opening"
  import type { Wins } from "$lib/wins"

  export let name: string
  /** Undefined while they aren't known: the numbers are then left out. */
  export let wins: Wins | undefined
  /** Their place shimmers meanwhile. */
  export let isLoading: boolean = false
  export let size: "phone" | "desktop" = "phone"
  /** In units. Without it, the box takes all the width around it. */
  export let width: number | undefined = undefined
  /**
   * Whether it falls when it appears. It has to be at the top of the screen, or below the status bar if
   * the page goes under it: the papers go on up to the edge of the screen.
   */
  export let falls: boolean = false

  const SMALLEST: Record<typeof size, number> = { phone: 130, desktop: 200 }

  // It waits above the screen for its pictures, for the loading screen to go, and for the first frame: Safari counts the time that it
  // takes to draw the page, which can be as long as the whole fall
  let button: HTMLButtonElement
  let isWaiting: boolean = falls
  onMount(async () => {
    if (!falls) return
    await Promise.all([picturesLoaded(button), whenOpened()])
    requestAnimationFrame(() => requestAnimationFrame(() => (isWaiting = false)))
  })

  const id: string = `wins-${count++}`
  let available: number = 0
  $: total = wins && wins.liberal + wins.fascist
  $: digits = String(Math.max(wins?.liberal ?? 0, wins?.fascist ?? 0)).length
  $: isWide = drawnWidth >= 190

  let drawnWidth: number
  $: drawnWidth = Math.round(Math.max(SMALLEST[size], width ?? available))
  let drawing: WinsBoxDrawing
  $: drawing = drawWinsBox({ width: drawnWidth, size, id, grain, above: falls ? 100 : undefined })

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
    bind:this={button}
    aria-label="{label}. Open your profile"
    class="wins"
    class:falls
    class:waiting={isWaiting}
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
    <span class="ribbon" style="transform-origin: {units(drawing.ring.x)} 0">
      <!-- eslint-disable-next-line svelte/no-at-html-tags -->
      <span aria-hidden="true" class="art">{@html drawing.ribbonSvg}</span>
      <span
        class="hanging"
        style="transform-origin: {units(drawing.ring.x)} {units(drawing.ring.y)}"
      >
        <!-- eslint-disable-next-line svelte/no-at-html-tags -->
        <span aria-hidden="true" class="art">{@html drawing.medalSvg}</span>
        <span
          class="medal"
          style="left: {units(drawing.medal.x)}; top: {units(
            drawing.medal.y - 0.6,
          )}; font-size: {units(totalSize)}"
        >
          {#if total !== undefined}{total}{:else if isLoading}<Shimmer />{/if}<small
            >{total === 1 ? "win" : "wins"}</small
          >
        </span>
      </span>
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
  /* It lands after 0.34s: that is 55.7% of `fall`, 16.8% of `sway` and 13.4% of `swing` */
  .falls {
    animation: fall 0.61s;
  }
  .falls .ribbon {
    animation: sway 2.02s;
  }
  .falls .hanging {
    animation: swing 2.54s, jolt 0.16s 0.34s;
  }
  .falls.waiting {
    visibility: hidden;
  }
  .falls.waiting,
  .falls.waiting .ribbon,
  .falls.waiting .hanging {
    animation: none;
  }
  /* Faster and faster: the way covered is the square of the time. It starts above the edge of the screen,
     to be fast already when it comes into sight. Its weight then takes it a little too low, which is
     softer than stopping dead. The papers go on far enough above the screen for that */
  @keyframes fall {
    0% {
      translate: 0 calc(-100% - 32 * var(--unit, 1px) - env(safe-area-inset-top, 0px));
      animation-timing-function: cubic-bezier(0.3333, 0, 0.6667, 0.3333);
    }
    55.7% {
      translate: 0 0;
      animation-timing-function: cubic-bezier(0.2, 0.7, 0.4, 1);
    }
    68% {
      translate: 0 calc(5 * var(--unit, 1px));
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    100% {
      translate: 0 0;
    }
  }
  /* The medal is left behind on the way down, and the stop throws it to the other side: at 13.4%.
     Each swing is then smaller */
  @keyframes swing {
    0% {
      rotate: 0deg;
      animation-timing-function: cubic-bezier(0.3333, 0, 0.6667, 0.3333);
    }
    13.4% {
      rotate: 12deg;
      animation-timing-function: cubic-bezier(0.39, 0.575, 0.565, 1);
    }
    18.1% {
      rotate: -26deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    28.3% {
      rotate: 17deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    38.6% {
      rotate: -11deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    48.8% {
      rotate: 7deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    59.1% {
      rotate: -4.5deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    69.2% {
      rotate: 3deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    79.5% {
      rotate: -1.8deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    89.7% {
      rotate: 1deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    100% {
      rotate: 0deg;
    }
  }
  /* The ribbon is held at the top: it moves less than its medal, at the same pace. Any further, and the
     end of the papers would show beside it */
  @keyframes sway {
    0% {
      rotate: 0deg;
      animation-timing-function: cubic-bezier(0.3333, 0, 0.6667, 0.3333);
    }
    16.8% {
      rotate: 1deg;
      animation-timing-function: cubic-bezier(0.39, 0.575, 0.565, 1);
    }
    22.8% {
      rotate: -3deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    35.7% {
      rotate: 2.1deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    48.5% {
      rotate: -1.4deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    61.4% {
      rotate: 0.9deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    74.3% {
      rotate: -0.5deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    87.1% {
      rotate: 0.2deg;
      animation-timing-function: cubic-bezier(0.445, 0.05, 0.55, 0.95);
    }
    100% {
      rotate: 0deg;
    }
  }
  /* The weight of the medal also pulls on the ring */
  @keyframes jolt {
    35% {
      translate: 0 calc(3 * var(--unit, 1px));
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .falls,
    .falls .ribbon,
    .falls .hanging {
      animation: none;
    }
  }
  .ribbon,
  .hanging {
    position: absolute;
    inset: 0;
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
  /* Under a status bar, there is more paper above the nickname: it goes up a little */
  .falls .nick {
    translate: 0 calc(-0.1 * env(safe-area-inset-top, 0px));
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
    /* all as tall as each other: the usual ones of this font go up or down, like letters */
    font-variant-numeric: lining-nums;
    line-height: 0.86;
  }
  .medal > small {
    font-size: 0.55em;
    line-height: 0.95;
  }
</style>
