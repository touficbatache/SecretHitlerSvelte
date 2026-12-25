<script lang="ts">
  /**
   * A window: its title, a dotted line, what it says, and a button to close it. With `isPage`, it is
   * a page of its own (Public games, Game history), with a button to go back.
   */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Icon, { type IconName } from "$lib/design/Icon.svelte"

  export let title: string
  /** Before the title, in gold. */
  export let icon: IconName | undefined = undefined
  export let isPage: boolean = false
  export let canClose: boolean = !isPage
  export let canGoBack: boolean = isPage

  const dispatch: EventDispatcher<{ back: void; close: void }> = createEventDispatcher<{
    back: void
    close: void
  }>()
</script>

<section aria-label={title} class="panel window" class:page={isPage}>
  {#if canGoBack}
    <button aria-label="Back" class="stamp back" on:click={() => dispatch("back")} type="button">
      <Icon name="back" size={22} />
    </button>
  {/if}
  <h2 class="e ts">
    {#if icon !== undefined}<Icon name={icon} size={28} />{/if}{title}
  </h2>
  <hr class="dots" />
  <slot />
  {#if canClose}
    <button aria-label="Close" class="stamp close" on:click={() => dispatch("close")} type="button">
      <Icon name="close" size={22} />
    </button>
  {/if}
</section>
