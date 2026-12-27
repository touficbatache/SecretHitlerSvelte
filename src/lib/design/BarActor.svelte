<script lang="ts">
  /** In the bar under the boards, the player everybody waits for: their seal, over their name. */
  import type { Character } from "$lib/design/characters"
  import Seat from "$lib/design/Seat.svelte"
  import type { Player } from "$lib/player"

  export let player: Player
  export let plate: "President" | "Chancellor" = "President"
  /** Left out when the player who looks may not know who it is. */
  export let character: Character | undefined = undefined
  /** Width of the seal, in pixels. */
  export let size: number = 64
</script>

<div class="actor">
  <Seat
    {character}
    colour={character === undefined ? "cream" : character.startsWith("liberal") ? "blue" : "red"}
    isReconnecting={!player.isConnected}
    {plate}
    {size}
  />
</div>

<style>
  .actor {
    display: flex;
    justify-content: center;
    margin: calc(-6px + 4 * var(--g)) 0 calc(4 * var(--g));
  }
</style>
