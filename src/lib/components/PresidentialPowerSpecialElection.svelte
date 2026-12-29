<script lang="ts">
  import { type ComponentType, createEventDispatcher, type EventDispatcher } from "svelte"

  import CountDown from "$lib/components/CountDown.svelte"
  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import Players from "$lib/components/Players.svelte"
  import PlayerView from "$lib/components/PlayerView.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import { candidates, knownCharacter } from "$lib/design/candidates"
  import type { GameDataPlayers, PresidentialPower } from "$lib/game_data"
  import type { Player } from "$lib/player"

  export let open: boolean
  /** The new look's bar to pick a player: with it, this shows that bar instead of a window. */
  export let pickBar: ComponentType | undefined = undefined
  export let players: GameDataPlayers | undefined = undefined
  export let president: Player | undefined = undefined
  export let presidentialPower: PresidentialPower | undefined = undefined
  /** When the pause after this phase ends (server time), if the game is in it. */
  export let pauseEndsAt: number | undefined = undefined
  /** The next President, once the server has the designation. */
  export let selectedPlayer: string | undefined = undefined
  /** This player's move is on its way to the server. */
  export let sending: boolean = false

  const dispatch: EventDispatcher<{ click: string }> = createEventDispatcher<{ click: string }>()

  // The President's pick before designating. Kept apart from the `selectedPlayer` prop, which
  // the page sets again on every game update: a player's connection changing would undo the pick.
  let pickedPlayer: string | undefined = undefined
  // Kept until the game moves on, so a designation that failed can be sent again
  $: if (!open) {
    pickedPlayer = undefined
  }

  let selectedPlayerObj: Player | undefined = undefined

  $: eligiblePlayers = players?.alive().filter((player) => !player.isPresident) ?? []
  // The same in the new look's bar, which gives the player's id
  let picked: string | undefined
  $: if (!open) {
    picked = undefined
  }

  $: isPresident = players?.self?.isPresident ?? false
  $: visibleRolePlayerIds = players?.visibleRolePlayerIds() ?? []

  $: if (presidentialPower === "done") {
    selectedPlayerObj = {
      ...players?.all.find((player) => player.id === selectedPlayer),
      isPresident: true,
    } as Player
  }

  let shownPresident: Player | undefined
  $: shownPresident =
    presidentialPower === "done"
      ? ({ ...president, isPreviousPresident: true } as Player)
      : president
</script>

{#if pickBar !== undefined}
  {#if open && presidentialPower === undefined}
    <svelte:component
      this={pickBar}
      bind:picked
      isSending={sending}
      on:confirm={({ detail }) => dispatch("click", detail)}
      on:info
      on:leave
      players={candidates(players, "specialElection")}
      president={isPresident ? undefined : president}
      presidentCharacter={knownCharacter(president, players)}
      reason="specialElection"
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
            player={shownPresident}
            hideExtras={true}
            hideVotes={true}
            showRole={president !== undefined && visibleRolePlayerIds.includes(president.id)}
          />
        </div>
      </div>
      <div class="w-full flex flex-col items-center gap-10">
        {#if presidentialPower === undefined}
          <span class="text-xl text-center mb-2 md:whitespace-nowrap">
            {#if isPresident}
              Choose the next President
            {:else}
              The President is choosing&nbsp;his&nbsp;successor...
            {/if}
          </span>
          <Players
            players={eligiblePlayers}
            cols={3}
            hideExtras={true}
            hidePlacards={true}
            hideVotes={true}
            highlightPlayer={pickedPlayer}
            on:click={isPresident ? ({ detail }) => (pickedPlayer = detail.id) : undefined}
            selectable={isPresident}
            showRoles={visibleRolePlayerIds}
          />
          {#if isPresident}
            <PlayfulButton
              enabled={pickedPlayer !== undefined && presidentialPower === undefined && !sending}
              on:click={() => {
                if (pickedPlayer !== undefined) {
                  dispatch("click", pickedPlayer)
                }
              }}
              size="small"
            >
              Designate
            </PlayfulButton>
          {/if}
        {:else}
          <span class="text-xl text-center mb-2 md:whitespace-nowrap">The next President is</span>
          <div class="w-1/3">
            <PlayerView
              player={selectedPlayerObj}
              hideExtras={true}
              hideVotes={true}
              showRole={selectedPlayer !== undefined &&
                visibleRolePlayerIds.includes(selectedPlayer)}
            />
          </div>
          <CountDown until={pauseEndsAt} />
        {/if}
      </div>
    </div>
  </FloatingWindow>
  <!-- END OF OLD LOOK -->
{/if}
