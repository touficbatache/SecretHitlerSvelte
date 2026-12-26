<script lang="ts">
  /**
   * The bar at the bottom of the screen when the President picks a player: the question, the players
   * and the button that confirms. For everybody else, who the President is and what they are doing.
   */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Choices from "$lib/design/Choices.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import { type Candidate, type PickReason, PICKS } from "$lib/design/picking"
  import { fitWidth } from "$lib/fit_width"

  export let reason: PickReason
  /** Everybody but the President. */
  export let players: readonly Candidate[]
  /** The team of the player who looks. Left out for a spectator. */
  export let team: "liberal" | "fascist" | undefined = undefined
  /** The President's name, unless this is their screen. */
  export let president: string | undefined = undefined
  /** The id of the picked player. */
  export let picked: string | undefined = undefined
  /** The move is on its way. */
  export let isSending: boolean = false
  /** Why the move failed. */
  export let error: string = ""

  const dispatch: EventDispatcher<{ confirm: string; info: void; leave: void }> =
    createEventDispatcher<{ confirm: string; info: void; leave: void }>()

  /** Different for each bar: the /design page shows several. */
  const questionId: string = `question-${Math.random().toString(36).slice(2)}`

  $: canPick = president === undefined
  $: colour = team === undefined ? "" : team === "liberal" ? "blue" : "red"
</script>

<section
  aria-labelledby={questionId}
  class="picking strip {colour}"
  class:dotted={team === undefined}
  class:waits={!canPick}
  style="--rows: {Math.ceil(players.length / 3)}"
>
  <header>
    <button
      aria-label="Game info"
      class="stamp {colour}"
      on:click={() => dispatch("info")}
      type="button"
    >
      <Icon name="info" />
    </button>
    <div>
      <h2 class="e ts" dir="auto" use:fitWidth={president}>
        {president ?? "You are the President"}
      </h2>
      {#if error !== ""}<p class="failure ts" role="alert">{error}</p>{/if}
      <p class={error === "" ? "question ts" : "said"} id={questionId} role="status">
        {canPick ? PICKS[reason].question : PICKS[reason].waiting}
      </p>
    </div>
    <button
      aria-label="Leave for now"
      class="stamp {colour}"
      on:click={() => dispatch("leave")}
      type="button"
    >
      <Icon name="leave" />
    </button>
  </header>
  <Choices {canPick} disabled={isSending} labelledBy={questionId} {players} {reason} bind:picked />
  {#if canPick}
    <button
      class="btn e {PICKS[reason].button}"
      disabled={picked === undefined || isSending}
      on:click={() => picked !== undefined && dispatch("confirm", picked)}
      type="button"
    >
      {PICKS[reason].confirm}
    </button>
  {/if}
</section>
