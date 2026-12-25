<script lang="ts">
  /** The colours of a piece. Its variants are their names, each ending with its code: "page #0d0d0d". */
  import { type PieceId, PIECES } from "$lib/design/catalogue"
  import Variant from "$lib/design/gallery/Variant.svelte"

  export let of: PieceId

  $: names = PIECES.find((piece) => piece.id === of)?.variants ?? []
</script>

{#each names as name}
  <Variant {name}>
    <span style="background: {name.slice(name.lastIndexOf('#'))}" />
  </Variant>
{/each}

<style>
  span {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    box-shadow: 0 0 0 1px rgba(243, 232, 204, 0.25), 0 3px 6px rgba(0, 0, 0, 0.5);
  }
</style>
