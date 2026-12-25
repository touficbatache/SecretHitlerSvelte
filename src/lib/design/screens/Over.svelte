<script lang="ts">
  /** A window over the page, which goes dark behind it. A window higher than the screen scrolls. */
  import "$lib/design/new_look.css"
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"
  import { fade } from "svelte/transition"

  import { clickOutside } from "$lib/click_outside"

  /** What the window is, for people who can't see it. */
  export let label: string
  /** A tap beside the window, or the Escape key, closes it. */
  export let canDismiss: boolean = true
  /** The widest it can be, in pixels. */
  export let width: number = 380
  /** The window stays inside the screen, and what is in it scrolls. */
  export let isFitted: boolean = false

  const dispatch: EventDispatcher<{ close: null }> = createEventDispatcher<{ close: null }>()

  let box: HTMLElement

  onMount(() => {
    // The keyboard goes to the window, then back to the button that opened it
    const opener: Element | null = document.activeElement
    if (!box.contains(opener)) box.focus()
    return () => {
      // Another window may have opened in the meantime: it keeps the keyboard
      const isFree: boolean =
        document.activeElement === document.body || box.contains(document.activeElement)
      if (isFree && opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  })

  function close() {
    if (canDismiss) dispatch("close")
  }
</script>

<svelte:window on:keydown={({ key }) => key === "Escape" && close()} />

<div class="new-look over z-max" class:fitted={isFitted} transition:fade={{ duration: 150 }}>
  <div class="veil" />
  <div
    bind:this={box}
    aria-label={label}
    aria-modal="true"
    class="box"
    role="dialog"
    style:max-width="{width}px"
    tabindex="-1"
    use:clickOutside={{ callback: close }}
  >
    <slot />
  </div>
</div>

<style>
  .over {
    position: fixed;
    inset: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    padding: calc(24px + env(safe-area-inset-top)) 20px calc(24px + env(safe-area-inset-bottom));
    overflow: hidden auto;
  }
  .over > .veil {
    position: fixed;
    z-index: 0;
  }
  .box {
    position: relative;
    z-index: 1;
    width: 100%;
    margin: auto;
    outline: none;
  }
  .fitted {
    grid-template-rows: minmax(0, 1fr);
  }
  .fitted > .box {
    display: flex;
    flex-direction: column;
    max-height: 100%;
  }
</style>
