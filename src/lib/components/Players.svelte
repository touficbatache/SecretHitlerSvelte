<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import PlayerView from "$lib/components/PlayerView.svelte"
  import { Compact } from "$lib/enums"
  import type { Player } from "$lib/player"

  export let cols: number = 5
  export let compact: Compact = Compact.always
  export let fillRemaining: boolean = false
  export let highlight: boolean = false
  export let highlightPlayer: string | undefined = undefined
  export let players: Player[] | undefined
  export let showCount: boolean = false
  export let showRoles: string[] | undefined = undefined
  export let showSelf: boolean = true

  const dispatch: EventDispatcher<{ click: Player }> = createEventDispatcher<{ click: Player }>()

  /// Essentials are:
  /// - Placards
  /// - Votes
  export let hidePlacards: boolean = false
  export let hideVotes: boolean = false

  /// Extras are:
  /// - Cards
  /// - Who's being investigated
  export let hideExtras: boolean = false

  export let hideName: boolean = false

  export let hideConnectionIssues: boolean = false

  /// These players can be picked. Without it, they can't be picked from the keyboard.
  export let selectable: boolean = false

  $: renderedPlayers = [
    ...(players ?? []),
    ...(fillRemaining
      ? Array(10 - (players?.length ?? 0)).fill({
          name: "...",
          isDummy: true,
          isConnected: true,
        })
      : []),
  ].filter((player: Player) => showSelf || !player.self)
</script>

<div
  class="w-full flex flex-col items-center"
  class:gap-y-4={compact === Compact.always || compact === Compact.mobile}
  class:md:gap-y-4={compact === Compact.desktop}
  class:gap-y-7={compact === Compact.never || compact === Compact.desktop}
  class:md:gap-y-7={compact === Compact.mobile || compact === Compact.desktop}
>
  {#if showCount}
    <span>Players {players?.length ?? 0}/10</span>
  {/if}

  <div
    class="w-full grid gap-x-6 text-sm"
    class:gap-y-3={compact === Compact.always || compact === Compact.mobile}
    class:md:gap-y-3={compact === Compact.desktop}
    class:gap-y-7={compact === Compact.never || compact === Compact.desktop}
    class:md:gap-y-7={compact === Compact.mobile || compact === Compact.desktop}
    style:grid-template-columns="repeat({cols}, minmax(0, 1fr))"
  >
    {#each renderedPlayers as player}
      <PlayerView
        {player}
        hideConnectionIssue={hideConnectionIssues}
        {hideExtras}
        {hideName}
        {hidePlacards}
        {hideVotes}
        highlight={highlight || highlightPlayer === player.id}
        on:click={() => dispatch("click", player)}
        {selectable}
        showRole={showRoles?.includes(player.id) ?? false}
      />
    {/each}
  </div>
</div>
