<script lang="ts">
  /** The draw or the discard pile: face-down policies, thinner as it empties. */
  export let name: "Draw" | "Discard"
  export let count: number
  /** Any CSS length. */
  export let width: string = "50px"
</script>

<div aria-label="{name} pile: {count} {count === 1 ? 'card' : 'cards'}" role="img">
  <!-- moves.ts deals from it, and discards to it -->
  <div
    class="card policy-back pile"
    class:empty={count === 0}
    data-pile={name}
    style="--w: {width}; --n: {count}"
  />
  <span class="ts">{name} {count}</span>
</div>

<style>
  [role="img"] {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    font-size: 14px;
  }
</style>
