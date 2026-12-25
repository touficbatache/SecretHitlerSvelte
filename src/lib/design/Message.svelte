<script lang="ts">
  /**
   * A message over the game: a policy that was enacted, with its card and its colour, or anything
   * else, with an icon. It can hold a countdown, a button (slot "action") and a cross to close it.
   * With `button`, the whole message is one.
   */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Card from "$lib/design/Card.svelte"
  import Countdown from "$lib/design/Countdown.svelte"
  import Icon, { type IconName } from "$lib/design/Icon.svelte"

  export let policy: "liberal" | "fascist" | undefined = undefined
  export let icon: IconName | undefined = undefined
  /** The seconds left, if the message counts down. */
  export let seconds: number | undefined = undefined
  /** What the cross does, in words. Without it, there is no cross. */
  export let closeLabel: string | undefined = undefined
  /** Something went wrong: screen readers say it at once. */
  export let isAlert: boolean = false
  export let button: boolean = false

  const dispatch: EventDispatcher<{ close: void }> = createEventDispatcher<{ close: void }>()
</script>

<svelte:element
  this={button ? "button" : "div"}
  class="panel slim message"
  class:blue={policy === "liberal"}
  class:red={policy === "fascist"}
  on:click
  role={button ? undefined : isAlert ? "alert" : "status"}
  type={button ? "button" : undefined}
>
  {#if policy !== undefined}<Card kind="policy-{policy}" width="30px" />{/if}
  {#if icon !== undefined}<Icon name={icon} />{/if}
  <span class="text"><slot /></span>
  {#if seconds !== undefined}<Countdown {seconds} />{/if}
  {#if $$slots.action || closeLabel !== undefined}
    <span class="actions">
      <slot name="action" />
      {#if closeLabel !== undefined}
        <button
          aria-label={closeLabel}
          class="stamp small"
          on:click={() => dispatch("close")}
          type="button"
        >
          <Icon name="close" size={18} />
        </button>
      {/if}
    </span>
  {/if}
</svelte:element>
