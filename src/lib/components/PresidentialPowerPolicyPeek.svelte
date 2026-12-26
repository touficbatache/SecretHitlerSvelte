<script lang="ts">
  import Icon from "@iconify/svelte"

  import { browser } from "$app/environment"
  import * as ApiClient from "$lib/api_client"
  import CountDown from "$lib/components/CountDown.svelte"
  import Deck from "$lib/components/Deck.svelte"
  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import PlayerView from "$lib/components/PlayerView.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import {
    type ActionResult,
    describeFailure,
    type MoveFailure,
    powerActionId,
  } from "$lib/game_action"
  import type { GameDataPlayers, PresidentialPower } from "$lib/game_data"
  import { usesNewLook } from "$lib/new_look"
  import type { Player } from "$lib/player"
  import {
    powerCacheKey,
    readPowerCache,
    removePowerCache,
    writePowerCache,
  } from "$lib/power_cache"
  import { createTimers, type Timers } from "$lib/timers"

  const isNewLook: boolean = usesNewLook()

  const timers: Timers = createTimers()

  export let enactedPolicyCount: number
  export let gameCode: string
  export let gameStartedAt: number | undefined = undefined
  export let open: boolean
  export let players: GameDataPlayers | undefined = undefined
  export let president: Player | undefined = undefined
  export let presidentialPower: PresidentialPower | undefined = undefined
  /** When the pause after this phase ends (server time), if the game is in it. */
  export let pauseEndsAt: number | undefined = undefined

  let cards: string[] = []
  // A request is on its way: the peek, or closing it
  let isSending: boolean = false
  let error: string | undefined

  $: isPresident = players?.self?.isPresident ?? false

  $: if (browser && open) {
    policyPeek()
  }

  async function policyPeek() {
    error = undefined
    if (isPresident) {
      const cacheKey: string = powerCacheKey("policyPeek", gameCode, enactedPolicyCount)
      const cachedPolicies: string | null = readPowerCache("policyPeek", cacheKey)
      if (cachedPolicies != null) {
        cards = cachedPolicies.split(",")
      } else if (presidentialPower !== "done" && !isSending) {
        // Also asked when the peek already happened but its cards aren't here (the answer was
        // lost, or the page was opened on another device): the server repeats its answer
        isSending = true
        const result: ActionResult = await ApiClient.sendAction(
          gameCode,
          { type: "usePower" },
          { actionId: powerActionId(gameStartedAt, enactedPolicyCount) },
        )
        isSending = false
        if (result.ok) {
          if (result.data.policies !== undefined) {
            cards = result.data.policies.split(",")
            writePowerCache(cacheKey, result.data.policies)
          }
        } else {
          const failure: MoveFailure = describeFailure(result.error)
          // Once the peek happened, a refusal only means its cards can't be shown again
          if (presidentialPower === undefined || failure.canRetry) {
            error = failure.message
          }
        }
      }
    } else {
      cards = ["", "", ""]
    }
  }

  async function nextElection() {
    if (isPresident && presidentialPower === "consumed" && !isSending) {
      const cacheKey: string = powerCacheKey("policyPeek", gameCode, enactedPolicyCount)
      error = undefined
      isSending = true
      const result: ActionResult = await ApiClient.sendAction(gameCode, { type: "endPower" })
      isSending = false
      if (!result.ok) {
        // The cards stay, and so does the Done button. Unless the game moved on anyway.
        if (presidentialPower === "consumed") {
          error = describeFailure(result.error).message
        }
        return
      }
      timers.setTimeout(() => {
        removePowerCache(cacheKey)
        cards = []
      }, 10000)
    }
  }
</script>

{#if isNewLook}
  {#if open}
    {#await import("$lib/design/screens/Table.svelte") then { PolicyMove }}
      <PolicyMove
        {cards}
        error={isPresident ? error : undefined}
        hasCaptions={isPresident}
        heading={isPresident ? "You are the President" : undefined}
        isSwiped={isPresident}
        on:minimize
        {president}
        team={players?.self?.membership}
        title={isPresident
          ? "Swipe and peek at the next 3 policies"
          : "The President is peeking at the next 3 policies"}
        visibleRolePlayerIds={players?.visibleRolePlayerIds() ?? []}
      >
        <svelte:fragment slot="note">
          {#if isPresident && cards.length > 0}Remember the policies' order!{/if}
          <CountDown
            classContainer="relative h-8"
            classNumber="absolute inset-0 text-2xl"
            until={pauseEndsAt}
          />
        </svelte:fragment>
        <svelte:fragment slot="actions">
          {#if isPresident && error !== undefined && cards.length === 0}
            <button class="btn" on:click={policyPeek} type="button">
              <span class="e">Try again</span>
            </button>
          {:else if isPresident}
            <button
              class="btn green"
              disabled={presidentialPower !== "consumed" || isSending}
              on:click={nextElection}
              type="button"
            >
              <span class="e">Done</span>
            </button>
          {/if}
        </svelte:fragment>
      </PolicyMove>
    {/await}
  {/if}
{:else}
  <FloatingWindow
    allowDismiss={false}
    allowMinimize={true}
    bind:open
    classes="w-full md:w-fit px-4"
    on:minimize
  >
    <div
      class="md:w-screen md:max-w-4xl flex flex-col md:flex-row justify-center items-center px-6 md:px-16 py-8 shadow-frame bg-[#141414] rounded-lg gap-10 md:gap-48"
    >
      <div class="flex flex-col items-center gap-6">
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
            showRole={president !== undefined &&
              (players?.visibleRolePlayerIds() ?? []).includes(president.id)}
          />
        </div>
        <span class="text-center">
          {#if isPresident}
            Swipe and peek at the&nbsp;next&nbsp;3&nbsp;policies
          {:else}
            The President is peeking at the&nbsp;next&nbsp;3&nbsp;policies
          {/if}
        </span>
        <div class="w-60 h-60 mb-10">
          {#if error !== undefined && cards.length === 0}
            <!-- The peek failed: in place of the cards, why, and a way to ask again -->
            <div class="h-full flex flex-col justify-center items-center gap-4 text-center">
              <span class="text-[#B71C1C]" role="alert">{error}</span>
              <PlayfulButton on:click={policyPeek} size="small">Try again</PlayfulButton>
            </div>
          {:else}
            <Deck {cards} center={true} interactive={isPresident} />
          {/if}
        </div>
        {#if isPresident}
          {#if error !== undefined && cards.length > 0}
            <span class="text-center text-[#B71C1C]" role="alert">{error}</span>
          {/if}
          <PlayfulButton
            enabled={presidentialPower === "consumed" && !isSending}
            on:click={nextElection}
            size="small"
          >
            Done
          </PlayfulButton>
          <span class="text-sm text-center text-neutral-400">
            <Icon class="inline align-[-0.14rem]" icon="fa:info-circle" />&nbsp;&nbsp;Remember the
            policies' order!
          </span>
        {/if}
        <CountDown until={pauseEndsAt} />
      </div>
    </div>
  </FloatingWindow>
{/if}
