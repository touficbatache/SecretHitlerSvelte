<script lang="ts">
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import { goto } from "$app/navigation"
  import { page } from "$app/stores"
  import { isReadyToPlay } from "$lib/account"
  import * as ApiClient from "$lib/api_client"
  import type { GameplayApiResponse } from "$lib/api_client"
  import { serverNow } from "$lib/clock"
  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import Players from "$lib/components/Players.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import type { GameDataPlayers, GameDataPolicies } from "$lib/game_data"
  import { endingReason, playAgainTimeLeft } from "$lib/game_ending"
  import { usesNewLook } from "$lib/new_look"
  import type { PlayerMembership } from "$lib/player"
  import { createTimers, type Timers } from "$lib/timers"

  export let board: GameDataPolicies["board"]
  /** When the game ended, once it's archived: "Play again" goes away an hour later. */
  export let endedAt: number | undefined = undefined
  export let gameCode: string
  /** Where the game is archived. */
  export let gameKey: string | undefined = undefined
  /** What leaving does, if this isn't the player's current game. */
  export let leave: (() => unknown) | undefined = undefined
  export let leaveLabel: string = "Leave"
  export let open: boolean
  export let players: GameDataPlayers | undefined
  /** A spectator doesn't play in the next game. */
  export let watching: boolean = false
  export let winningTeam: PlayerMembership | undefined

  const isNewLook: boolean = usesNewLook()

  const dispatch: EventDispatcher<{ minimize: null }> = createEventDispatcher<{ minimize: null }>()

  $: reason = winningTeam === undefined ? undefined : endingReason(winningTeam, board)

  const timers: Timers = createTimers()
  let canPlayAgain: boolean = !watching
  $: if (!watching) {
    const timeLeft: number = playAgainTimeLeft(endedAt, serverNow())
    canPlayAgain = timeLeft > 0
    if (canPlayAgain && endedAt !== undefined) {
      timers.setTimeout(() => (canPlayAgain = false), timeLeft)
    }
  }

  let isJoining: boolean = false
  /** Why the next game couldn't be joined, if it couldn't. */
  let failure: string | undefined

  async function playAgain() {
    if (isJoining) return
    failure = undefined
    isJoining = true
    if (!isReadyToPlay($page.data.user)) {
      await completeAccount()
      return
    }
    const response: GameplayApiResponse = await ApiClient.playAgain(gameCode, gameKey)
    if (response.error?.code === "EMAIL_REQUIRED") {
      await completeAccount()
      return
    }
    if (response.error !== undefined) {
      failure = response.error.message
      isJoining = false
      return
    }
    // From there the layout follows the next game's status. Without this, a player whose next
    // game is already being played would stay on this page, which was opened for the old one.
    await goto("/waitingRoom", { replaceState: true })
  }

  /** The player is never asked for an email or a nickname over a game: that page does it. */
  async function completeAccount(): Promise<void> {
    // That page goes on from the player's current game: an old one has to be it first
    if (gameKey !== undefined && $page.data.gameCode !== gameCode) {
      await ApiClient.returnToGame(gameKey)
    }
    await goto("/playAgain", { replaceState: true })
  }

  function leaveNow(): unknown {
    return leave !== undefined ? leave() : ApiClient.leaveGame()
  }
</script>

{#if isNewLook}
  {#if open && winningTeam !== undefined}
    {#await import("$lib/design/screens/Table.svelte") then { Ending }}
      <Ending
        {failure}
        {canPlayAgain}
        {isJoining}
        {leaveLabel}
        losers={(winningTeam === "liberal" ? players?.fascists : players?.liberals) ?? []}
        on:board={() => dispatch("minimize")}
        on:leave={leaveNow}
        on:playAgain={playAgain}
        reason={reason ?? ""}
        team={winningTeam}
        winners={(winningTeam === "liberal" ? players?.liberals : players?.fascists) ?? []}
      />
    {/await}
  {/if}
  <!-- OLD LOOK -->
{:else}
  <FloatingWindow
    allowDismiss={false}
    bind:open
    classes="w-full max-h-full md:w-auto md:h-full flex flex-col px-4 md:py-4 md:items-center"
  >
    <!-- Scrolls when the screen is too small for everyone, so the buttons below always show. The
         padding, undone by the margins, leaves room for the glow and the frames, which would
         otherwise be cut at the edges. -->
    <div class="min-h-0 -mx-4 -mt-14 px-4 pt-14 pb-1 flex flex-col md:items-center overflow-y-auto">
      {#if winningTeam === "fascist"}
        <div class="px-28">
          <div
            class="aspect-[1535/1986] bg-illustration-fascist bg-cover drop-shadow-[0_0_50px_rgba(214,13,0,0.7)]"
          />
        </div>
        <div
          class="flex flex-col gap-4 -mt-10 px-4 pb-6 pt-14 shadow-frame bg-[#141414] rounded-lg"
        >
          <div class="flex flex-col items-center">
            <h3 class="font-eskapade_fraktur text-5xl md:text-6xl uppercase">Fascists</h3>
            <span class="font-futura text-base md:text-lg uppercase tracking-widest"
              >won the game</span
            >
            <span class="pt-2 text-center">{reason}</span>
          </div>
          <Players
            cols={Math.min(Math.max(players?.fascists.length ?? 0, 3), 4)}
            hideExtras={true}
            hidePlacards={true}
            hideVotes={true}
            highlightPlayer={players?.self?.id}
            players={players?.fascists}
            showRoles={players?.fascists.map((p) => p.id)}
          />
        </div>
        <div class="flex items-center gap-4 py-1">
          <div class="flex-1 h-0.5 bg-neutral-50/30" />
          <h3 class="font-futura text-base md:text-lg uppercase tracking-widest">vs</h3>
          <div class="flex-1 h-0.5 bg-neutral-50/30" />
        </div>
        <div class="flex flex-col gap-4 px-6 py-3 shadow-frame bg-[#141414] rounded-lg">
          <Players
            cols={4}
            hideExtras={true}
            hidePlacards={true}
            hideVotes={true}
            highlightPlayer={players?.self?.id}
            players={players?.liberals}
            showRoles={players?.liberals.map((p) => p.id)}
          />
        </div>
      {:else if winningTeam === "liberal"}
        <div class="px-28">
          <div
            class="aspect-square bg-illustration-liberal bg-cover bg-center drop-shadow-[0_0_50px_rgba(0,145,179,0.7)] shadow-blue-liberal/30"
          />
        </div>
        <div
          class="flex flex-col gap-4 -mt-16 px-6 pb-6 pt-20 shadow-frame bg-[#141414] rounded-lg"
        >
          <div class="flex flex-col items-center">
            <h3 class="font-eskapade_fraktur text-5xl md:text-6xl uppercase">Liberals</h3>
            <span class="font-futura text-base md:text-lg uppercase tracking-widest"
              >won the game</span
            >
            <span class="pt-2 text-center">{reason}</span>
          </div>
          <Players
            cols={Math.min(players?.liberals.length ?? 0, 4)}
            hideExtras={true}
            hidePlacards={true}
            hideVotes={true}
            highlightPlayer={players?.self?.id}
            players={players?.liberals}
            showRoles={players?.liberals.map((p) => p.id)}
          />
        </div>
        <div class="flex items-center gap-4 py-1">
          <div class="flex-1 h-0.5 bg-neutral-50/30" />
          <h3 class="font-futura text-base md:text-lg uppercase tracking-widest">vs</h3>
          <div class="flex-1 h-0.5 bg-neutral-50/30" />
        </div>
        <div class="flex flex-col gap-4 px-6 py-3 shadow-frame bg-[#141414] rounded-lg">
          <Players
            cols={4}
            hideExtras={true}
            hidePlacards={true}
            hideVotes={true}
            highlightPlayer={players?.self?.id}
            players={players?.fascists}
            showRoles={players?.fascists.map((p) => p.id)}
          />
        </div>
      {/if}
    </div>
    <!-- Two rows on a phone, where the three buttons don't fit side by side. All of them wait for the
         answer: a player who left meanwhile would be brought into the next game anyway. -->
    <div class="w-full shrink-0 flex flex-wrap justify-center gap-x-4 gap-y-3 pt-3 pb-4">
      {#if failure !== undefined}
        <span class="w-full text-center" role="alert">Couldn't join the next game: {failure}</span>
      {/if}
      {#if canPlayAgain}
        <PlayfulButton
          enabled={!isJoining}
          extraClasses="w-full md:w-auto"
          on:click={playAgain}
          size="small"
        >
          {#if isJoining}
            Joining...
          {:else}
            Play again
          {/if}
        </PlayfulButton>
      {/if}
      <PlayfulButton enabled={!isJoining} on:click={() => dispatch("minimize")} size="small">
        See the board
      </PlayfulButton>
      <PlayfulButton enabled={!isJoining} on:click={leaveNow} size="small">
        {leaveLabel}
      </PlayfulButton>
    </div>
  </FloatingWindow>
  <!-- END OF OLD LOOK -->
{/if}
