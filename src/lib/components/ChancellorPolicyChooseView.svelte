<script lang="ts">
  import Icon from "@iconify/svelte"
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Deck from "$lib/components/Deck.svelte"
  import DiscardPages from "$lib/components/DiscardPages.svelte"
  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import PlayerView from "$lib/components/PlayerView.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PolicyRow from "$lib/components/PolicyRow.svelte"
  import { knownCharacter } from "$lib/design/candidates"
  import type CardBar from "$lib/design/CardBar.svelte"
  import { chancellorWaitingWords, chancellorWords } from "$lib/design/move_words"
  import type { GameDataPlayers, GameDataSession } from "$lib/game_data"

  export let boardFascistPolicyCount: number | undefined
  export let currentSession: GameDataSession | undefined = undefined
  export let open: boolean
  export let players: GameDataPlayers | undefined = undefined
  /** This player's move is on its way to the server. */
  export let sending: boolean = false
  /** The new look: the cards are in the bar under the boards, not in a window. */
  export let cardBar: typeof CardBar | undefined = undefined

  const dispatch: EventDispatcher<{ click: string; turn: null; veto: null }> =
    createEventDispatcher<{ click: string; turn: null; veto: null }>()

  let discarded: number | undefined
  $: if (!open) discarded = undefined

  $: isPresident = players?.self?.isPresident ?? false
  $: isChancellor = players?.self?.isChancellor ?? false
  $: visibleRolePlayerIds = players?.visibleRolePlayerIds() ?? []

  $: isVetoRefused = currentSession?.isVetoRefused === true
  $: canAskForVeto = boardFascistPolicyCount === 5 && !isVetoRefused
  $: hand = currentSession?.hand ?? []

  /** `turn`: the player chose another card, so what they were doing no longer counts. */
  function pick(index: number) {
    discarded = index
    dispatch("turn")
  }
</script>

{#if cardBar !== undefined}
  {#if open}
    <svelte:component
      this={cardBar}
      actor={isChancellor ? undefined : currentSession?.chancellor()}
      actorCharacter={knownCharacter(currentSession?.chancellor(), players)}
      actorPlate="Chancellor"
      cards={isChancellor ? hand : ["", ""]}
      {discarded}
      isSending={sending}
      on:confirm={({ detail }) => dispatch("click", hand[detail])}
      on:info
      on:leave
      on:pick={({ detail }) => pick(detail)}
      says={isChancellor
        ? chancellorWords(isVetoRefused, canAskForVeto)
        : chancellorWaitingWords(
            currentSession?.chancellor()?.name ?? "",
            { isPresident, isChancellor },
            isVetoRefused,
            canAskForVeto,
          )}
      team={players?.self?.membership}
    >
      <svelte:fragment slot="actions">
        {#if isChancellor && canAskForVeto && hand.length > 0}
          <button
            class="btn dark"
            disabled={sending}
            on:click={() => dispatch("veto")}
            type="button"
          >
            <span class="e">Ask for Veto</span>
          </button>
        {/if}
      </svelte:fragment>
    </svelte:component>
  {/if}
  <!-- OLD LOOK -->
{:else}
  <FloatingWindow
    allowDismiss={false}
    allowMinimize={true}
    bind:open
    classes="w-full md:w-fit px-4"
    on:minimize
  >
    <div
      class="px-6 md:px-16 py-8 shadow-frame bg-[#141414] rounded-lg"
      class:md:w-[46rem]={isChancellor}
    >
      <DiscardPages
        hand={isChancellor ? currentSession?.hand : undefined}
        let:choose
        let:isReturning
        on:discard={({ detail }) => dispatch("click", detail)}
        on:turn
        outcome="enact"
        {sending}
      >
        <div class="flex flex-col md:flex-row justify-center items-center gap-10 md:gap-32">
          {#if currentSession?.presidentId !== undefined && currentSession?.chancellorId !== undefined}
            <div class="flex flex-col items-center gap-4 md:gap-10">
              <span class="text-2xl font-futura">
                {#if isPresident || isChancellor}
                  Your Government
                {:else}
                  The Government
                {/if}
              </span>
              <div class="w-full grid grid-cols-2 gap-8">
                <PlayerView
                  player={currentSession.president()}
                  hideExtras={true}
                  hideVotes={true}
                  showRole={visibleRolePlayerIds.includes(currentSession.presidentId)}
                />
                <PlayerView
                  player={currentSession.chancellor()}
                  hideExtras={true}
                  hideVotes={true}
                  showRole={visibleRolePlayerIds.includes(currentSession.chancellorId)}
                />
              </div>
            </div>
          {/if}
          <div class="flex flex-col items-center gap-6">
            <span class="text-center">
              {#if isChancellor}
                Choose 1 policy to discard
              {:else}
                The Chancellor is discarding 1 policy
              {/if}
            </span>
            {#if !isChancellor}
              <div class="w-60 h-60 mb-10">
                <Deck cards={["", ""]} center={true} expanded={true} />
              </div>
            {:else if currentSession?.hand !== undefined}
              <PolicyRow
                cards={currentSession.hand}
                isDealt={isReturning}
                on:select={({ detail }) => choose(detail)}
              />
              {#if canAskForVeto}
                <PlayfulButton enabled={!sending} on:click={() => dispatch("veto")} size="small">
                  Ask for Veto
                </PlayfulButton>
              {/if}
            {/if}
            {#if isChancellor}
              <span class="text-sm text-center text-neutral-400">
                {#if !isVetoRefused}
                  <Icon class="inline align-[-0.14rem]" icon="fa:info-circle" />&nbsp;&nbsp;The
                  President handed you 2&nbsp;policies,<br />you have to discard one and enact the
                  other
                  {#if canAskForVeto}
                    <br /> or you can ask for a veto
                  {/if}
                {:else}
                  <Icon class="inline align-[-0.14rem]" icon="fa:info-circle" />&nbsp;&nbsp;The
                  President refused your veto request,<br />you're now forced to enact a policy
                {/if}
              </span>
            {:else if isPresident}
              <span class="text-sm text-center text-neutral-400">
                {#if !isVetoRefused}
                  <Icon class="inline align-[-0.14rem]" icon="fa:info-circle" />&nbsp;&nbsp;You
                  handed your Chancellor 2&nbsp;policies,<br />they have to discard one and enact
                  the other
                  {#if canAskForVeto}
                    <br /> or they can ask for a veto
                  {/if}
                {:else}
                  <Icon class="inline align-[-0.14rem]" icon="fa:info-circle" />&nbsp;&nbsp;You
                  refused your Chancellor's veto request,<br />they're now forced to enact a policy
                {/if}
              </span>
            {:else}
              <span class="text-sm text-center text-neutral-400">
                {#if !isVetoRefused}
                  <Icon class="inline align-[-0.14rem]" icon="fa:info-circle" />&nbsp;&nbsp;The
                  Chancellor was handed 2&nbsp;policies,<br />they have to discard one and enact the
                  other
                  {#if canAskForVeto}
                    <br /> or they can ask for a veto
                  {/if}
                {:else}
                  <Icon class="inline align-[-0.14rem]" icon="fa:info-circle" />&nbsp;&nbsp;The
                  President refused the Chancellor's veto request, they're now forced to enact a
                  policy
                {/if}
              </span>
            {/if}
          </div>
        </div>
      </DiscardPages>
    </div>
  </FloatingWindow>
  <!-- END OF OLD LOOK -->
{/if}
