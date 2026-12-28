<script context="module" lang="ts">
  /** Each one on the page needs its own ids inside its SVG. */
  let count: number = 0
</script>

<script lang="ts">
  /** The player's wins in My account: a banner for each team, and the medal with the total. */
  import grain from "$lib/design/art/grain.webp"
  import dove from "$lib/design/art/wins-dove.webp"
  import skull from "$lib/design/art/wins-skull.webp"
  import { room } from "$lib/design/room"
  import Shimmer from "$lib/design/Shimmer.svelte"
  import { type BannersDrawing, drawBanners } from "$lib/design/wins_art"
  import type { Wins } from "$lib/wins"

  /** Undefined while they aren't known: the numbers are then left out. */
  export let wins: Wins | undefined
  /** Their place shimmers meanwhile. */
  export let isLoading: boolean = false

  const id: string = `win-banners-${count++}`
  /** The texts need this much. With less, on the smallest phones, all of it gets smaller. */
  const SMALLEST: number = 335
  let available: number = 0
  $: scale = available === 0 ? 1 : Math.min(1, available / SMALLEST)
  let drawing: BannersDrawing
  $: drawing = drawBanners({ width: Math.max(SMALLEST, available), id, grain })
  $: total = wins && wins.liberal + wins.fascist

  const words: (count: number | undefined) => string = (count) => (count === 1 ? "win" : "wins")
</script>

<div
  class="banners"
  style:height="{drawing.height * scale}px"
  use:room={(width) => (available = width)}
>
  <div class="drawn" style:transform={scale < 1 ? `scale(${scale})` : null}>
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    <span aria-hidden="true" class="art">{@html drawing.svg}</span>
    {#each [{ team: "liberal", count: wins?.liberal, icon: dove, wide: 94, place: drawing.liberal }, { team: "fascist", count: wins?.fascist, icon: skull, wide: 78, place: drawing.fascist }] as { team, count, icon, wide, place }}
      <p
        class="team-{team}"
        class:is-wide={available >= 380}
        style="left: {place.left}px; top: {place.top}px; width: {place.width}px; height: {place.height}px"
      >
        <img alt="" height="100" src={icon} width={wide} />
        <span
          ><b
            >{#if count !== undefined}{count}{:else if isLoading}<Shimmer />{/if}</b
          >
          {words(count)}<br />as {team}</span
        >
      </p>
    {/each}
    <!-- Its letters are a little low in their lines -->
    <p class="medal" style="left: {drawing.medal.x}px; top: {drawing.medal.y - 1.3}px">
      <span class:is-long={(total ?? 0) > 99}
        >{#if total !== undefined}{total}{:else if isLoading}<Shimmer />{/if}</span
      >{words(total)}
    </p>
  </div>
</div>

<style>
  .banners {
    position: relative;
    margin-block: 3px 17px;
  }
  .drawn {
    transform-origin: 0 0;
  }
  .art {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .art > :global(svg) {
    display: block;
    max-width: none;
  }
  p {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    margin: 0;
    font-size: 15.5px;
    line-height: 1.2;
    white-space: nowrap;
  }
  .team-liberal {
    color: var(--blue-ink);
  }
  .team-fascist {
    color: #ffd9b8;
  }
  img {
    flex: none;
    width: auto;
    height: 26px;
  }
  b {
    font-size: 19px;
    font-weight: inherit;
    line-height: 1;
  }
  .is-wide {
    gap: 10px;
    font-size: 16.5px;
  }
  .is-wide > img {
    height: 30px;
  }
  .is-wide b {
    font-size: 20px;
  }
  .medal {
    flex-direction: column;
    gap: 0;
    transform: translate(-50%, -50%);
    color: #2a1a06;
    font-family: "New Look Title", serif;
    /* all as tall as each other: the usual ones of this font go up or down, like letters */
    font-variant-numeric: lining-nums;
    font-size: 17px;
    line-height: 0.9;
  }
  .medal > span {
    font-size: 30px;
    line-height: 0.9;
  }
  .medal > .is-long {
    font-size: 23px;
  }
</style>
