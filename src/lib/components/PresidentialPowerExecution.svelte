<script lang="ts">
  import { type ComponentType, createEventDispatcher, type EventDispatcher } from "svelte"

  import CountDown from "$lib/components/CountDown.svelte"
  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import Players from "$lib/components/Players.svelte"
  import PlayerView from "$lib/components/PlayerView.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import { candidates, knownCharacter } from "$lib/design/candidates"
  import type { GameDataPlayers, PresidentialPower } from "$lib/game_data"
  import { executionText } from "$lib/moments"
  import type { Player } from "$lib/player"

  /** The player who was just executed, during the pause after the execution. */
  export let executedPlayer: Player | undefined = undefined
  export let open: boolean
  /** The new look's bar to pick a player: with it, this shows that bar instead of a window. */
  export let pickBar: ComponentType | undefined = undefined
  export let players: GameDataPlayers | undefined = undefined
  export let president: Player | undefined = undefined
  export let presidentialPower: PresidentialPower | undefined = undefined
  /** When the pause after this phase ends (server time), if the game is in it. */
  export let pauseEndsAt: number | undefined = undefined
  /** This player's move is on its way to the server. */
  export let sending: boolean = false

  const dispatch: EventDispatcher<{ click: string }> = createEventDispatcher<{ click: string }>()

  let selectedPlayer: Player | undefined = undefined

  // The selection is kept until the game moves on, so an execution that failed can be sent again
  $: if (!open) {
    selectedPlayer = undefined
  }

  // With the player who was just executed, so everyone sees who it was
  $: shownPlayers =
    players?.all.filter(
      (player) => !player.isPresident && (!player.isExecuted || player.id === executedPlayer?.id),
    ) ?? []
  // The same in the new look's bar, which gives the player's id
  let picked: string | undefined
  $: if (!open) {
    picked = undefined
  }

  $: isPresident = players?.self?.isPresident ?? false
  $: visibleRolePlayerIds = players?.visibleRolePlayerIds() ?? []
</script>

{#if pickBar !== undefined}
  {#if open && executedPlayer === undefined}
    <svelte:component
      this={pickBar}
      bind:picked
      isSending={sending || presidentialPower !== undefined}
      on:confirm={({ detail }) => dispatch("click", detail)}
      on:info
      on:leave
      players={candidates(players, "execution")}
      president={isPresident ? undefined : president}
      presidentCharacter={knownCharacter(president, players)}
      reason="execution"
      team={players?.self?.membership}
    />
  {/if}
  <!-- OLD LOOK -->
{:else}
  <FloatingWindow
    allowDismiss={false}
    allowMinimize={true}
    bind:open
    classes="w-full px-4 md:w-auto md:h-full md:py-4 md:flex md:items-center"
    on:minimize
  >
    <div
      class="md:w-screen md:max-w-4xl flex flex-col md:grid md:grid-cols-2 items-center p-10 md:px-24 shadow-frame bg-[#141414] rounded-lg gap-10 md:gap-24"
    >
      <div class="w-full flex flex-col items-center gap-10">
        {#if isPresident}
          <p class="flex flex-col items-center">
            <span class="text-xl font-futura">You are the </span>
            <span class="text-4xl font-eskapade_fraktur -mt-1">President</span>
          </p>
        {/if}
        <div class="w-1/3">
          <PlayerView
            player={president}
            hideExtras={true}
            hideVotes={true}
            showRole={president !== undefined && visibleRolePlayerIds.includes(president.id)}
          />
        </div>
      </div>
      <div class="w-full flex flex-col items-center gap-10">
        <span class="text-xl text-center mb-2 md:whitespace-nowrap">
          {#if executedPlayer !== undefined}
            {executionText(executedPlayer)}
          {:else if isPresident}
            Execute a player
          {:else}
            The President is executing&nbsp;a&nbsp;player...
          {/if}
        </span>
        <Players
          players={shownPlayers}
          cols={3}
          hideExtras={true}
          hidePlacards={true}
          hideVotes={true}
          highlightPlayer={executedPlayer?.id ?? selectedPlayer?.id}
          on:click={isPresident ? ({ detail }) => (selectedPlayer = detail) : undefined}
          selectable={isPresident && presidentialPower === undefined}
          showRoles={visibleRolePlayerIds}
        />
        {#if isPresident && executedPlayer === undefined}
          <PlayfulButton
            enabled={selectedPlayer !== undefined && presidentialPower === undefined && !sending}
            on:click={() => {
              if (selectedPlayer !== undefined) {
                dispatch("click", selectedPlayer.id)
              }
            }}
            size="small"
          >
            Execute
          </PlayfulButton>
        {/if}
        <CountDown until={pauseEndsAt} />
      </div>
    </div>
  </FloatingWindow>
  <!-- END OF OLD LOOK -->
{/if}
