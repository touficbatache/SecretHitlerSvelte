<script lang="ts">
  /** A window over the page, which goes dark behind it. A window higher than the screen scrolls. */
  import "$lib/design/new_look.css"
  import { createEventDispatcher, type EventDispatcher, onMount, tick } from "svelte"
  import { fade } from "svelte/transition"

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
  // Read here: what is in the window may take the focus before onMount
  const opener: Element | null = document.activeElement

  onMount(() => {
    // The keyboard goes to the window, then back to the button that opened it
    if (!box.contains(document.activeElement)) box.focus()
    return async () => {
      // The page behind the sign-in window can only take the focus once it has been updated
      await tick()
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
  <!-- Only a click that starts and ends here: selecting a text can end beside the window -->
  <div class="veil" on:click={close} role="presentation" />
  <div
    bind:this={box}
    aria-label={label}
    aria-modal="true"
    class="box"
    role="dialog"
    style:max-width="{width}px"
    tabindex="-1"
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
  @media (max-width: 899px) {
    .over {
      padding-inline: 16px;
    }
    .box :global(.window:not(.page) > .close) {
      right: -8px;
    }
    .box :global(.window:not(.page) > .back) {
      left: -8px;
      top: -14px;
    }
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
