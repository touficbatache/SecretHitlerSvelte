<script lang="ts">
  /**
   * The start of a game: your secret role, how your team wins, how it loses, then a countdown.
   * routes/intro says when each step comes.
   */
  import { fade } from "svelte/transition"

  import CountDown from "$lib/components/CountDown.svelte"
  import Card from "$lib/design/Card.svelte"
  import type { Character } from "$lib/design/characters"
  import RoleBanner from "$lib/design/RoleBanner.svelte"
  import RoleCard from "$lib/design/RoleCard.svelte"
  import IntroSections from "$lib/design/screens/IntroSections.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"
  import type { Player } from "$lib/player"
  import type { IntroFascist } from "$lib/teams"

  /** From 1 to 4. */
  export let step: number
  export let player: Player | undefined
  export let fascists: readonly IntroFascist[] = []
  /** The game goes without the explanations: only the role, over a small countdown. */
  export let isShort: boolean = false
  /** When the intro ends, on the server's clock. */
  export let until: number | undefined = undefined

  $: character = player?.assetReference as Character | undefined
</script>

<Screen>
  <div class="intro" class:short={isShort}>
    {#if step === 4}
      <div class="count" in:fade={{ duration: 300 }}>
        <CountDown classContainer="" classNumber="intro-number" {until} />
      </div>
    {:else}
      {#if character !== undefined}
        <div class="top"><RoleBanner {character} /></div>
      {/if}
      {#key step}
        <div class="step" in:fade={{ duration: 300 }}>
          {#if step === 1}
            <div class="role">
              {#if character !== undefined}
                <RoleCard {character} width="var(--W)" />
              {/if}
              {#if player?.membership !== undefined}
                <Card kind="member-{player.membership}" width="var(--W)" />
              {/if}
            </div>
            <p class="ts">
              {#if player?.role === "liberal"}
                You have a majority, but you don't know for sure who anyone is
              {:else}
                You must resort to secrecy and sabotage to accomplish your goals
              {/if}
            </p>
          {:else}
            <IntroSections {fascists} isLosing={step === 3} role={player?.role} />
          {/if}
        </div>
      {/key}
      {#if isShort}
        <div class="count small">
          <CountDown classContainer="" classNumber="intro-number" {until} />
        </div>
      {/if}
    {/if}
  </div>
</Screen>

<style>
  .intro {
    box-sizing: border-box;
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100dvh;
    min-height: 480px;
    padding: calc(20px + env(safe-area-inset-top)) 22px calc(20px + env(safe-area-inset-bottom));
    text-align: center;
  }
  /* room for the countdown */
  .short {
    padding-bottom: calc(68px + env(safe-area-inset-bottom));
  }
  .top {
    flex: none;
    align-self: center;
    width: min(100%, 420px);
  }
  .step {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    min-height: 0;
  }
  .role {
    --W: min(44vw, 27dvh, 250px);
    isolation: isolate;
    display: flex;
    justify-content: center;
  }
  .role > :global(.card) {
    transform: rotate(-5deg);
  }
  .role > :global(.card + .card) {
    z-index: -1;
    margin-left: calc(var(--W) * -0.12);
    transform: rotate(6deg);
  }
  p {
    max-width: 420px;
    margin: 0;
    font-size: 20px;
    line-height: 1.35;
    text-wrap: balance;
  }
  .count {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--amber);
    font: var(--weight) 120px/1 var(--title-font);
  }
  .count.small {
    inset: auto 0 calc(16px + env(safe-area-inset-bottom));
    height: 48px;
    font-size: 44px;
  }
  .count :global([role="timer"]) {
    display: grid;
  }
  .count :global(.intro-number) {
    grid-area: 1/1;
  }
</style>
