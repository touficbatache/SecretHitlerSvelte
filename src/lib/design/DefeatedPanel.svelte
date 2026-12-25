<script lang="ts">
  /** The team that lost, on the end screens: 2 to 4 fascists, or 3 to 6 liberals. */
  import type { Character } from "$lib/design/characters"
  import Seat from "$lib/design/Seat.svelte"

  export let team: "liberal" | "fascist"
  export let players: readonly { character: Character; name: string; isSelf?: boolean }[]

  $: colour = team === "liberal" ? ("blue" as const) : ("red" as const)
</script>

<section aria-label="Defeated" class="panel {colour} deep defeated">
  <h2 class="e ts">Defeated</h2>
  <ul class:many={players.length > 4}>
    {#each players as { character, name, isSelf }}
      <li><Seat {character} {colour} {isSelf} {name} size={players.length > 4 ? 42 : 48} /></li>
    {/each}
  </ul>
</section>
