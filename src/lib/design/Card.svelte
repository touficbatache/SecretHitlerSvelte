<script context="module" lang="ts">
  /** What each card is, for people who can't see it. */
  // eslint-disable-next-line @typescript-eslint/typedef -- its keys are the type CardKind
  const LABELS = {
    "ballot-back": "Ballot, face down",
    "ballot-ja": "Ja",
    "ballot-nein": "Nein",
    "member-back": "Party membership, face down",
    "member-fascist": "Party membership: Fascist",
    "member-liberal": "Party membership: Liberal",
    "policy-back": "Policy, face down",
    "policy-fascist": "Fascist policy",
    "policy-liberal": "Liberal policy",
  }

  export type CardKind = keyof typeof LABELS
</script>

<script lang="ts">
  /**
   * A policy, a ballot or a party membership card. The secret role has its own component,
   * RoleCard.svelte. A card to tap is a button: it grows a little under the mouse, and comes forward when chosen.
   */
  export let kind: CardKind
  /** Any CSS length. */
  export let width: string = "79px"
  export let button: boolean = false
  export let disabled: boolean = false
  /** When a card had to be chosen: whether it was this one. */
  export let chosen: boolean | undefined = undefined
  let classes: string = ""
  export { classes as class }

  $: look = `card ${kind} ${classes}`
</script>

{#if button}
  <button
    aria-label={LABELS[kind]}
    aria-pressed={chosen}
    class={look}
    class:chosen={chosen === true}
    class:dimmed={chosen === false}
    {disabled}
    on:click
    style="--w: {width}"
    type="button"
  />
{:else}
  <div
    aria-label={LABELS[kind]}
    class={look}
    class:chosen={chosen === true}
    class:dimmed={chosen === false}
    role="img"
    style="--w: {width}"
  />
{/if}
