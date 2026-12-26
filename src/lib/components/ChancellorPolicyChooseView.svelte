<script lang="ts">
  import Icon from "@iconify/svelte"
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Deck from "$lib/components/Deck.svelte"
  import DiscardPages from "$lib/components/DiscardPages.svelte"
  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import PlayerView from "$lib/components/PlayerView.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PolicyRow from "$lib/components/PolicyRow.svelte"
  import type { GameDataPlayers, GameDataSession } from "$lib/game_data"
  import { usesNewLook } from "$lib/new_look"

  export let boardFascistPolicyCount: number | undefined
  export let currentSession: GameDataSession | undefined = undefined
  export let open: boolean
  export let players: GameDataPlayers | undefined = undefined
  /** This player's move is on its way to the server. */
  export let sending: boolean = false

  const isNewLook: boolean = usesNewLook()

  const dispatch: EventDispatcher<{ click: string; veto: null }> = createEventDispatcher<{
    click: string
    veto: null
  }>()

  $: isPresident = players?.self?.isPresident ?? false
  $: isChancellor = players?.self?.isChancellor ?? false
  $: visibleRolePlayerIds = players?.visibleRolePlayerIds() ?? []

  $: isVetoRefused = currentSession?.isVetoRefused === true
  $: canAskForVeto = boardFascistPolicyCount === 5 && !isVetoRefused
</script>

{#if isNewLook}
  {#if open}
    {#await import("$lib/design/screens/Table.svelte") then { PolicyMove }}
      <DiscardPages
        hand={isChancellor ? currentSession?.hand : undefined}
        let:choose
        let:chosenIndex
        let:confirm
        let:goBack
        on:discard={({ detail }) => dispatch("click", detail)}
        on:turn
        outcome="enact"
        {sending}
      >
        <PolicyMove
          canChoose={isChancellor}
          cards={isChancellor ? currentSession?.hand ?? [] : ["", ""]}
          chancellor={currentSession?.chancellor()}
          {chosenIndex}
          hasCaptions={isChancellor}
          heading={isPresident || isChancellor ? "Your Government" : "The Government"}
          on:back={goBack}
          on:choose={({ detail }) => choose(detail)}
          on:confirm={confirm}
          on:minimize
          outcome="enact"
          president={currentSession?.president()}
          {sending}
          team={players?.self?.membership}
          title={isChancellor
            ? "Choose 1 policy to discard"
            : "The Chancellor is discarding 1 policy"}
          {visibleRolePlayerIds}
        >
          <svelte:fragment slot="note">
            {#if isChancellor}
              {#if !isVetoRefused}
                The President handed you 2 policies, you have to discard one and enact the other
                {#if canAskForVeto}or you can ask for a veto{/if}
              {:else}
                The President refused your veto request, you're now forced to enact a policy
              {/if}
            {:else if isPresident}
              {#if !isVetoRefused}
                You handed your Chancellor 2 policies, they have to discard one and enact the other
                {#if canAskForVeto}or they can ask for a veto{/if}
              {:else}
                You refused your Chancellor's veto request, they're now forced to enact a policy
              {/if}
            {:else if !isVetoRefused}
              The Chancellor was handed 2 policies, they have to discard one and enact the other
              {#if canAskForVeto}or they can ask for a veto{/if}
            {:else}
              The President refused the Chancellor's veto request, they're now forced to enact a
              policy
            {/if}
          </svelte:fragment>
          <svelte:fragment slot="actions">
            {#if isChancellor && canAskForVeto && currentSession?.hand !== undefined}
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
        </PolicyMove>
      </DiscardPages>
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
{/if}
