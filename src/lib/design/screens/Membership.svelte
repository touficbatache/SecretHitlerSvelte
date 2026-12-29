<script lang="ts">
  /**
   * The party membership card of the investigated player, on the President's screen only: the others
   * see its back in the bar under the boards. On a phone it takes the whole screen, on a computer it
   * is the panel next to the boards. The rest is in components/PresidentialPowerInvestigation.svelte.
   */
  import "$lib/design/new_look.css"
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import CountDown from "$lib/components/CountDown.svelte"
  import Overlay from "$lib/components/Overlay.svelte"
  import type { Character } from "$lib/design/characters"
  import Icon from "$lib/design/Icon.svelte"
  import { membershipWords, type MoveWords } from "$lib/design/move_words"
  import Seat from "$lib/design/Seat.svelte"
  import TurningCard from "$lib/design/TurningCard.svelte"
  import { fitWidth } from "$lib/fit_width"
  import { nameInText } from "$lib/nickname"
  import type { Player, PlayerMembership } from "$lib/player"

  export let president: Player
  /** The name of the investigated player. */
  export let name: string
  /** Left out until the server has said it. */
  export let membership: PlayerMembership | undefined = undefined
  export let isSending: boolean = false
  export let error: string | undefined = undefined
  /** When the pause after this move ends (server time), once the President is done. */
  export let pauseEndsAt: number | undefined = undefined

  const dispatch: EventDispatcher<{ done: null; info: null; leave: null }> = createEventDispatcher<{
    done: null
    info: null
    leave: null
  }>()

  // The card arrives face down, then turns over
  let isShown: boolean = false
  onMount(() => {
    const timer: ReturnType<typeof setTimeout> = setTimeout(() => (isShown = true), 400)
    return () => clearTimeout(timer)
  })

  let innerHeight: number = 0
  $: sealSize = Math.round(Math.min(54, Math.max(40, 40 + (innerHeight - 553) * 0.06)))

  let says: MoveWords | undefined
  $: says = membership === undefined ? undefined : membershipWords(name, membership)
  let character: Character | undefined
  $: character = president.assetReference as Character | undefined
  let colour: "blue" | "red"
  $: colour = president.membership === "liberal" ? "blue" : "red"
</script>

<svelte:window bind:innerHeight />

<Overlay classes="new-look over-table absolute inset-0" windowClasses="hand-panel absolute inset-0">
  <!-- The panel, on a computer. Apart from what it holds, so that its edge doesn't scroll away -->
  <div class="panel frame {colour}" />
  <div class="membership quilt">
    <header>
      <p class="e ts">You are the President</p>
      <Seat {character} {colour} name={president.name} plate="President" size={sealSize} />
    </header>
    <div class="body">
      <h1 class="ts">{nameInText(name)}'s party membership card</h1>
      <TurningCard
        isOpen={isShown}
        kind={membership === undefined ? "member-back" : `member-${membership}`}
        width="var(--C)"
      />
      <p class="ts">Only you can see this</p>
    </div>
    <section aria-label="Membership card" class="picking strip {colour}">
      <header>
        <button
          aria-label="Game info"
          class="stamp {colour}"
          on:click={() => dispatch("info")}
          type="button"
        >
          <Icon name="info" />
        </button>
        <div aria-live="polite">
          {#if says !== undefined && isShown}
            <h2 class="e ts" dir="auto" use:fitWidth={says.title}>{says.title}</h2>
            {#if error === undefined}<p class="advice ts">{says.text}</p>{/if}
          {/if}
          {#if error !== undefined}<p class="failure ts" role="alert">{error}</p>{/if}
        </div>
        <button
          aria-label="Leave for now"
          class="stamp {colour}"
          on:click={() => dispatch("leave")}
          title="Leave for now"
          type="button"
        >
          <Icon name="leave" />
        </button>
      </header>
      {#if pauseEndsAt === undefined}
        <button
          class="btn mint"
          class:busy={isSending}
          disabled={isSending}
          on:click={() => dispatch("done")}
          type="button"
        >
          <span class="e">I got it</span>
        </button>
      {:else}
        <CountDown classContainer="pause" classNumber="number" isStill until={pauseEndsAt} />
      {/if}
    </section>
  </div>
</Overlay>

<style>
  .membership {
    --C: min(200px, 50vw, (100vh - 400px) * 0.7);
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    height: 100%;
    overflow: hidden auto;
    text-align: center;
  }
  @supports (height: 100dvh) {
    .membership {
      --C: min(200px, 50vw, (100dvh - 400px) * 0.7);
    }
  }
  .frame {
    display: none;
  }
  h1,
  p {
    margin: 0;
    font-weight: inherit;
  }
  .membership > header {
    flex: none;
    display: grid;
    justify-items: center;
    gap: clamp(6px, 1.2dvh, 10px);
    padding-top: calc(clamp(10px, 3dvh, 28px) + env(safe-area-inset-top, 0px));
  }
  .membership > header > p {
    color: var(--amber);
    font-size: clamp(18px, 2.6dvh, 22px);
    line-height: 1.15;
  }
  .body {
    flex: 1 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: clamp(9px, 2dvh, 18px);
    padding: clamp(10px, 2.4dvh, 24px) 20px;
  }
  .body > .ts {
    max-width: 340px;
    font-size: clamp(14.5px, 2dvh, 17px);
    line-height: 1.2;
    text-wrap: balance;
  }
  /* The card is thick: its edge takes some of the space under it */
  .body > p {
    margin-top: 7px;
  }
  .membership > .picking {
    flex: none;
  }
  .picking > header {
    height: auto;
    min-height: calc(82px + 38 * var(--g));
  }
  /* The whole width: the stamps are higher, next to the title */
  .advice {
    margin: calc(5px + 3 * var(--g)) -40px 0;
    font-size: calc(14.5px + 2 * var(--g));
    line-height: 1.15;
    white-space: pre-line;
  }
  .picking > .btn {
    margin-top: 0;
  }
  .picking > :global(.pause) {
    height: calc(49.6px + 13.9 * var(--g));
  }

  /* A computer: the boards stay in sight on the left */
  @media (min-width: 900px) and (orientation: landscape) {
    .membership,
    .frame.frame {
      position: absolute;
      inset: 0;
      display: flex;
      height: auto;
    }
    .membership.membership {
      --screen-w: calc(clamp(358px, 30vw, 100dvh * 0.56) - 8px);
      background: none;
    }
    .membership > .picking.picking.picking {
      width: 100%;
      background: none;
    }
    .membership > .picking.picking::after {
      display: none;
    }
  }
</style>
