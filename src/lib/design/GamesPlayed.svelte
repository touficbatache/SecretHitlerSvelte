<script context="module" lang="ts">
  /** Each one on the page needs its own ids inside its SVG. */
  let drawn: number = 0
</script>

<script lang="ts">
  /** How many games a player has finished, under their wins. */
  import grain from "$lib/design/art/grain.webp"
  import { room } from "$lib/design/room"
  import Shimmer from "$lib/design/Shimmer.svelte"
  import { drawGamesPlayed, type GamesDrawing, type Place } from "$lib/design/wins_art"

  /** Undefined while it loads: its place shimmers. */
  export let count: number | undefined

  const id: string = `games-played-${drawn++}`
  let available: number = 0
  let drawing: GamesDrawing
  $: drawing = drawGamesPlayed({ width: Math.max(260, available), id, grain })

  const at: (place: Place) => string = ({ left, top, width, height }) =>
    `left: ${left}px; top: ${top}px; width: ${width}px; height: ${height}px`
</script>

<p class="games-played" style:height="{drawing.height}px" use:room={(width) => (available = width)}>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  <span aria-hidden="true" class="art">{@html drawing.svg}</span>
  <span class="label" style={at(drawing.label)}><span>Games<br />played</span></span>
  <b class:is-long={(count ?? 0) > 999} style={at(drawing.count)}
    >{#if count === undefined}<Shimmer />{:else}{count}{/if}</b
  >
</p>

<style>
  .games-played {
    position: relative;
    margin: 0;
  }
  .games-played > * {
    position: absolute;
  }
  .art {
    inset: 0;
    pointer-events: none;
  }
  .art > :global(svg) {
    display: block;
    max-width: none;
  }
  .label {
    display: grid;
    place-content: center;
    color: #79dcb8;
    font-size: 14.5px;
    letter-spacing: 0.05em;
    line-height: 1.08;
    text-align: center;
    text-transform: uppercase;
  }
  b {
    display: grid;
    place-content: center;
    color: #1f2925;
    font-family: "New Look Title", serif;
    /* all as tall as each other: the usual ones of this font go up or down, like letters */
    font-variant-numeric: lining-nums;
    font-size: 32px;
    font-weight: inherit;
    line-height: 1;
  }
  .is-long {
    font-size: 24px;
  }
</style>
