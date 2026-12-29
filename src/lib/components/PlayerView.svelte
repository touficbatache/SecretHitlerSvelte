<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  import Icon from "@iconify/svelte"

  import { ballotFace, type BallotFace } from "$lib/ballots"
  import { fitWidth } from "$lib/fit_width"
  import type { Player } from "$lib/player"
  import { portraitClass, roleCardClass } from "$lib/role_art"

  interface CustomPlayer extends Player {
    isDummy?: boolean
  }

  export let player: CustomPlayer | undefined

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

  export let highlight: boolean = false

  export let showRole: boolean = false

  export let revealCards: boolean = false

  export let hideConnectionIssue: boolean = false

  /// This player can be picked: they behave as a button, also from the keyboard
  export let selectable: boolean = false

  let ballot: BallotFace | undefined
  $: ballot = hideVotes ? undefined : ballotFace(player?.vote?.())

  $: isNameHighlighted = highlight && !player?.isDummy

  // Selects the player from the keyboard, like a button
  function onKeyDown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      event.currentTarget.click()
    }
  }
</script>

<!-- The tab stop comes with the button role, which the check of tab stops can't see -->
<!-- svelte-ignore a11y-no-noninteractive-tabindex -->
<div
  class="flex flex-col items-center cursor-default"
  class:opacity-30={player?.isDummy || player?.isExecuted}
  data-player
  data-executed={player?.isExecuted || undefined}
  role={selectable ? "button" : undefined}
  tabindex={selectable ? 0 : undefined}
  on:click
  on:keydown={selectable ? onKeyDown : undefined}
>
  <div class="relative w-full aspect-square">
    <div
      class="z-50 absolute w-full aspect-square bg-contain bg-center rounded-full {showRole
        ? portraitClass(player?.assetReference)
        : 'bg-player'}"
      class:shadow-player-frame={highlight && !player?.isDummy}
    />
    {#if !hidePlacards}
      {#if player?.isPresident}
        <div
          class="z-50 absolute bottom-0 w-full aspect-[1321/349] bg-placard-president bg-contain bg-center"
          data-placard="president"
        />
      {:else if player?.isChancellor}
        <div
          class="z-50 absolute bottom-0 w-full aspect-[1321/349] bg-placard-chancellor bg-contain bg-center"
          data-placard="chancellor"
        />
      {:else}
        {#if player?.isPreviousPresident}
          <div
            class="z-50 absolute bottom-0 w-full aspect-[1321/349] bg-placard-president bg-contain bg-center opacity-50"
            data-placard="previous-president"
          />
        {/if}
        {#if player?.isPreviousChancellor}
          <div
            class="z-50 absolute bottom-0 w-full aspect-[1321/349] bg-placard-chancellor bg-contain bg-center opacity-50"
            data-placard="previous-chancellor"
          />
        {/if}
      {/if}
    {/if}
    {#if !hideVotes}
      <div
        class="z-50 absolute top-0 right-0 rounded-sm w-1/3 aspect-[7/10] bg-contain bg-center rotate-[135deg] -mt-1"
        class:bg-card-ballot-ja={ballot === "ja"}
        class:bg-card-ballot-nein={ballot === "nein"}
        class:bg-card-ballot-backcover={ballot === "back"}
        data-ballot={ballot}
      />
    {/if}
    {#if !hideExtras}
      {#if revealCards}
        <div class="absolute -top-2.5 left-0 right-0 flex justify-center">
          <div
            class="z-40 rounded-sm h-6 aspect-[7/10] bg-contain bg-center -rotate-45 {roleCardClass(
              player?.assetReference,
            )}"
          />
          <div
            class="z-30 rounded-sm h-6 aspect-[7/10] bg-contain bg-center -rotate-[15deg] -ml-2.5 -mt-1"
            class:bg-card-membership-liberal={player?.membership === "liberal"}
            class:bg-card-membership-fascist={player?.membership === "fascist"}
          />
          <div
            class="z-20 rounded-sm h-6 aspect-[7/10] bg-card-ballot-ja bg-contain bg-center rotate-[15deg] -ml-2 -mt-1"
          />
          <div
            class="z-10 rounded-sm h-6 aspect-[7/10] bg-card-ballot-nein bg-contain bg-center rotate-45 -ml-2.5"
          />
        </div>
      {:else}
        <div class="absolute -bottom-[0.8rem] left-0 right-0 flex justify-center">
          <div
            class="z-40 rounded-sm h-6 aspect-[7/10] bg-card-role-backcover bg-contain bg-center -rotate-[135deg]"
          />
          <div
            class="z-30 rounded-sm h-6 aspect-[7/10] bg-card-membership-backcover bg-contain bg-center -rotate-[165deg] -ml-2.5 mt-1"
          />
          <div
            class="z-20 rounded-sm h-6 aspect-[7/10] bg-card-ballot-backcover bg-contain bg-center rotate-[165deg] -ml-2 mt-1"
          />
          <div
            class="z-10 rounded-sm h-6 aspect-[7/10] bg-card-ballot-backcover bg-contain bg-center rotate-[135deg] -ml-2.5"
          />
        </div>
      {/if}
    {/if}
    {#if !hideConnectionIssue && !player?.isConnected}
      <div
        class="absolute -top-2 -left-2 z-50 p-1 text-red-800 bg-black/80 border border-neutral-700 rounded-full animate-blink"
      >
        <Icon class="md:text-lg" icon="ph:wifi-x-bold" />
      </div>
    {/if}
  </div>
  {#if !hideName}
    <!-- A bit wider than the picture, but not enough to touch the name next to it -->
    <span
      class="w-max max-w-[calc(100%+1.25rem)] text-sm md:text-base text-center whitespace-nowrap [overflow-wrap:anywhere] [text-wrap:balance]"
      class:text-highlighted={isNameHighlighted}
      class:mt-5={!hideExtras && !revealCards}
      dir="auto"
      use:fitWidth={`${player?.name} ${isNameHighlighted}`}>{player?.name}</span
    >
  {/if}
</div>

<style>
  .text-highlighted {
    @apply min-w-full bg-sh-beige-dark rounded-md text-center text-black px-1;
  }
</style>
