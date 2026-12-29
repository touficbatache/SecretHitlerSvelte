<script context="module" lang="ts">
  /** Each one on the page needs its own ids inside its SVG. */
  let count: number = 0
</script>

<script lang="ts">
  /** A nickname on its paper: the player's own, with the button that changes it, or somebody else's. */
  import grain from "$lib/design/art/grain.webp"
  import Icon from "$lib/design/Icon.svelte"
  import { room } from "$lib/design/room"
  import { drawNameBox } from "$lib/design/wins_art"

  export let name: string
  export let canEdit: boolean = true

  const id: string = `nickname-box-${count++}`
  let available: number = 0
  $: drawing = drawNameBox({ width: Math.max(160, available), id, grain })
</script>

<div class="nick-box" style:height="{drawing.height}px" use:room={(width) => (available = width)}>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  <span aria-hidden="true" class="art">{@html drawing.svg}</span>
  <span class="nick" class:whole={!canEdit} dir="auto">{name}</span>
  {#if canEdit}
    <button aria-label="Edit your nickname" class="stamp" on:click type="button">
      <Icon name="edit" size={21} />
    </button>
  {/if}
</div>

<style>
  .nick-box {
    position: relative;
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
  .nick {
    position: absolute;
    left: 20px;
    right: 56px;
    top: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--black);
    font-family: "New Look Title", serif;
    font-size: 29px;
    line-height: 1.3;
  }
  .whole {
    right: 20px;
  }
  .stamp {
    position: absolute;
    right: -9px;
    top: -15px;
  }
</style>
