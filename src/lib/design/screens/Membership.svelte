<script lang="ts">
  /**
   * The party membership card of the investigated player. Only the President and that player see
   * its face. The rest is in components/PresidentialPowerInvestigation.svelte.
   */
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import type { CardKind } from "$lib/design/Card.svelte"
  import MoveWindow from "$lib/design/screens/MoveWindow.svelte"
  import TurningCard from "$lib/design/TurningCard.svelte"
  import type { Player, PlayerMembership } from "$lib/player"

  export let team: PlayerMembership | undefined = undefined
  export let heading: string | undefined = undefined
  export let president: Player | undefined = undefined
  export let visibleRolePlayerIds: readonly string[] = []
  export let title: string
  /** Left out when this player may not know it: the card stays face down. */
  export let membership: string | undefined = undefined
  /** This is the President's screen: the button "Done" is there. */
  export let isDone: boolean = false
  export let isSending: boolean = false
  export let error: string | undefined = undefined

  const dispatch: EventDispatcher<{ done: null; minimize: null }> = createEventDispatcher<{
    done: null
    minimize: null
  }>()

  // The card arrives face down, then turns over
  let isShown: boolean = false
  onMount(() => {
    const timer: ReturnType<typeof setTimeout> = setTimeout(() => (isShown = true), 400)
    return () => clearTimeout(timer)
  })

  function kindOf(membership: string | undefined): CardKind {
    if (membership === "liberal") return "member-liberal"
    return membership === "fascist" ? "member-fascist" : "member-back"
  }
</script>

<MoveWindow {heading} on:minimize {president} {team} {visibleRolePlayerIds}>
  <h2 class="e ts">{title}</h2>
  <TurningCard isOpen={isShown} kind={kindOf(membership)} width="min(200px, 48vw, 26dvh)" />
  {#if error !== undefined}<p class="error ts" role="alert">{error}</p>{/if}
  <slot />
  <svelte:fragment slot="actions">
    {#if isDone}
      <button
        class="btn green"
        disabled={isSending}
        on:click={() => dispatch("done")}
        type="button"
      >
        <span class="e">Done</span>
      </button>
    {/if}
  </svelte:fragment>
</MoveWindow>

<style>
  h2,
  p {
    margin: 0;
  }
  h2 {
    max-width: 330px;
    color: var(--amber);
    font-size: min(27px, 7vw);
    text-wrap: balance;
  }
</style>
