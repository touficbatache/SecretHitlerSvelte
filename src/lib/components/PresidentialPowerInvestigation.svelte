<script lang="ts">
  import type { ComponentType } from "svelte"

  import { browser } from "$app/environment"
  import * as ApiClient from "$lib/api_client"
  import CountDown from "$lib/components/CountDown.svelte"
  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import Players from "$lib/components/Players.svelte"
  import PlayerView from "$lib/components/PlayerView.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import { candidates, knownCharacter } from "$lib/design/candidates"
  import type CardBar from "$lib/design/CardBar.svelte"
  import { membershipWaitingWords } from "$lib/design/move_words"
  import { type ActionResult, describeFailure, powerActionId } from "$lib/game_action"
  import type { GameDataPlayers, PresidentialPower } from "$lib/game_data"
  import { nameInText } from "$lib/nickname"
  import type { Player } from "$lib/player"
  import {
    powerCacheKey,
    readPowerCache,
    removePowerCache,
    writePowerCache,
  } from "$lib/power_cache"
  import { createTimers, type Timers } from "$lib/timers"

  const timers: Timers = createTimers()

  export let beingInvestigatedPlayerId: string | undefined
  export let enactedPolicyCount: number
  export let gameCode: string
  export let gameStartedAt: number | undefined = undefined
  export let open: boolean
  /** The new look's bar to pick a player: with it, this shows that bar instead of a window. */
  export let pickBar: ComponentType | undefined = undefined
  /** The same to show the card to the others. */
  export let cardBar: typeof CardBar | undefined = undefined
  export let players: GameDataPlayers | undefined = undefined
  export let president: Player | undefined = undefined
  export let presidentialPower: PresidentialPower | undefined = undefined
  /** When the pause after this phase ends (server time), if the game is in it. */
  export let pauseEndsAt: number | undefined = undefined

  let isRequestSent: boolean = false
  let error: string | undefined
  let membership: string | undefined = undefined
  let selectedPlayer: Player | undefined = undefined

  $: nonInvestigatedPlayers =
    players?.alive().filter((player) => !player.isPresident && !player.isInvestigated) ?? []
  // The player picked in the new look's bar
  let picked: string | undefined
  $: if (!open) {
    picked = undefined
  }

  $: isPresident = players?.self?.isPresident ?? false
  $: visibleRolePlayerIds = players?.visibleRolePlayerIds() ?? []

  $: cacheKey = powerCacheKey("investigation", gameCode, enactedPolicyCount)

  // Each investigation starts with nothing sent: the same President can get this power twice
  $: cacheKey, (isRequestSent = false)

  $: if (browser && open) {
    restoreInvestigation(cacheKey)
  }

  function restoreInvestigation(cacheKey: string) {
    const cachedInvestigation: string | null = readPowerCache("investigation", cacheKey)
    if (cachedInvestigation != null) {
      const storageJson: { membership: string; player: Player } = JSON.parse(cachedInvestigation)
      membership = storageJson.membership
      selectedPlayer = storageJson.player
    }
  }

  $: if (beingInvestigatedPlayerId !== undefined) {
    selectedPlayer = players?.all.find((player) => player.id === beingInvestigatedPlayerId)
    if (beingInvestigatedPlayerId === players?.self?.id) {
      membership = players?.self?.membership
    } else if (!isPresident) {
      // The President keeps the membership the investigation revealed to them
      membership = undefined
    }
  }

  // The investigation happened but its result isn't here (the answer was lost, or the page was
  // opened on another device): asked again, once, the server repeats its answer
  let askedAgainFor: string | undefined
  $: if (
    browser &&
    open &&
    isPresident &&
    presidentialPower === "consumed" &&
    membership === undefined &&
    beingInvestigatedPlayerId !== undefined &&
    !isRequestSent &&
    askedAgainFor !== cacheKey
  ) {
    askedAgainFor = cacheKey
    investigate(beingInvestigatedPlayerId)
  }

  function investigateLoyalty() {
    if (isPresident && selectedPlayer !== undefined && !isRequestSent) {
      investigate(selectedPlayer.id)
    }
  }

  async function investigate(targetId: string) {
    const investigationCacheKey: string = cacheKey
    error = undefined
    isRequestSent = true
    const result: ActionResult = await ApiClient.sendAction(
      gameCode,
      { type: "usePower", targetId },
      { actionId: powerActionId(gameStartedAt, enactedPolicyCount, targetId) },
    )
    isRequestSent = false
    if (result.ok) {
      if (result.data.membership !== undefined) {
        membership = result.data.membership
        writePowerCache(
          investigationCacheKey,
          JSON.stringify({
            membership: result.data.membership,
            player: players?.all.find((player) => player.id === targetId),
          }),
        )
      }
    } else if (presidentialPower === undefined) {
      // The selection stays, so the President can send it again
      error = describeFailure(result.error).message
    }
  }

  async function nextElection() {
    if (isPresident && presidentialPower === "consumed" && !isRequestSent) {
      const investigationCacheKey: string = cacheKey
      error = undefined
      isRequestSent = true
      const result: ActionResult = await ApiClient.sendAction(gameCode, { type: "endPower" })
      isRequestSent = false
      if (!result.ok) {
        // The result stays, and so does the button. Unless the game moved on anyway.
        if (presidentialPower === "consumed") {
          error = describeFailure(result.error).message
        }
        return
      }

      timers.setTimeout(() => {
        removePowerCache(investigationCacheKey)
        membership = undefined
        selectedPlayer = undefined
      }, 10000)
    }
  }
</script>

{#if pickBar !== undefined && presidentialPower === undefined}
  {#if open}
    <svelte:component
      this={pickBar}
      bind:picked
      error={(isPresident && error) || ""}
      isSending={isRequestSent}
      on:confirm={({ detail }) => investigate(detail)}
      on:info
      on:leave
      players={candidates(players, "investigation")}
      president={isPresident ? undefined : president}
      presidentCharacter={knownCharacter(president, players)}
      reason="investigation"
      team={players?.self?.membership}
    />
  {/if}
{:else if cardBar !== undefined && isPresident}
  {#if open && president !== undefined}
    {#await import("$lib/design/screens/Table.svelte") then { Membership }}
      <Membership
        {error}
        isSending={isRequestSent}
        membership={membership === "liberal" || membership === "fascist" ? membership : undefined}
        name={selectedPlayer?.name ?? ""}
        on:done={nextElection}
        on:info
        on:leave
        {pauseEndsAt}
        {president}
      />
    {/await}
  {/if}
{:else if cardBar !== undefined}
  {#if open}
    <svelte:component
      this={cardBar}
      actor={president}
      actorCharacter={knownCharacter(president, players)}
      cards={[`member-${membership ?? "back"}`]}
      label="Membership card"
      on:info
      on:leave
      {pauseEndsAt}
      says={membershipWaitingWords(
        president?.name ?? "",
        players?.self !== undefined && players.self.id === selectedPlayer?.id
          ? undefined
          : nameInText(selectedPlayer?.name),
      )}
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
        {#if presidentialPower === undefined}
          <span class="text-center">
            {#if isPresident}
              Investigate a player's loyalty
            {:else}
              The President is investigating a&nbsp;player's&nbsp;loyalty
            {/if}
          </span>
          <Players
            players={nonInvestigatedPlayers}
            cols={3}
            hideExtras={true}
            hidePlacards={true}
            hideVotes={true}
            highlightPlayer={selectedPlayer?.id}
            on:click={isPresident ? ({ detail }) => (selectedPlayer = detail) : undefined}
            selectable={isPresident}
            showRoles={visibleRolePlayerIds}
          />
          {#if isPresident}
            <PlayfulButton
              enabled={selectedPlayer !== undefined && !isRequestSent}
              on:click={investigateLoyalty}
              size="small"
            >
              Investigate
            </PlayfulButton>
          {/if}
        {:else}
          <span class="text-center">
            {#if isPresident}
              You're seeing {nameInText(selectedPlayer?.name)}'s&nbsp;membership&nbsp;card
            {:else if players?.self?.id === selectedPlayer?.id}
              The President is seeing your&nbsp;membership&nbsp;card
            {:else}
              The President is seeing {nameInText(selectedPlayer?.name)}'s&nbsp;membership&nbsp;card
            {/if}
          </span>
          <div
            class="w-1/2 rounded-lg aspect-[7/10] bg-contain bg-center"
            class:bg-card-membership-liberal={membership === "liberal"}
            class:bg-card-membership-fascist={membership === "fascist"}
            class:bg-card-membership-backcover={membership === undefined}
          />
          {#if isPresident}
            <PlayfulButton
              enabled={presidentialPower !== "done" && !isRequestSent}
              on:click={nextElection}
              size="small">Done</PlayfulButton
            >
          {/if}
        {/if}
        {#if isPresident && error !== undefined}
          <span class="text-center text-[#B71C1C]" role="alert">{error}</span>
        {/if}
        <CountDown until={pauseEndsAt} />
      </div>
    </div>
  </FloatingWindow>
  <!-- END OF OLD LOOK -->
{/if}
