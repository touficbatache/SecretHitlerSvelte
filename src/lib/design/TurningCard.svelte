<script lang="ts">
  /** A card with its back. It turns over when `isOpen` changes. */
  import Card, { type CardKind } from "$lib/design/Card.svelte"

  export let kind: CardKind
  /** Any CSS length. */
  export let width: string = "79px"
  export let isOpen: boolean = true
  /** For moves.ts, which deals and discards it. */
  export let element: HTMLElement | undefined = undefined

  $: back = `${kind.split("-")[0]}-back` as CardKind
</script>

<div bind:this={element} class="turning" class:closed={!isOpen}>
  <span aria-hidden={!isOpen}><Card {kind} {width} /></span>
  <span aria-hidden={isOpen}><Card kind={back} {width} /></span>
</div>
