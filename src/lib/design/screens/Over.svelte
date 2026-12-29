<script lang="ts">
  /** A window over the page, which goes dark behind it. A window higher than the screen scrolls. */
  import "$lib/design/new_look.css"
  import { createEventDispatcher, type EventDispatcher, onMount, tick } from "svelte"

  import Overlay from "$lib/components/Overlay.svelte"
  import { stayAboveKeyboard } from "$lib/design/above_keyboard"

  /** What the window is, for people who can't see it. */
  export let label: string
  /** A tap beside the window, or the Escape key, closes it. */
  export let canDismiss: boolean = true
  /** The widest it can be, in pixels. */
  export let width: number = 380
  /** The window stays inside the screen, and what is in it scrolls. */
  export let isFitted: boolean = false

  const dispatch: EventDispatcher<{ close: null }> = createEventDispatcher<{ close: null }>()

  let box: HTMLElement | undefined
  // Read here: what is in the window may take the focus before onMount
  const opener: Element | null = document.activeElement

  onMount(() => {
    // The keyboard goes to the window, then back to the button that opened it
    if (!box?.contains(document.activeElement)) box?.focus()
    const place: HTMLElement | null | undefined = box?.parentElement
    const letGo: (() => void) | undefined = box && place ? stayAboveKeyboard(place, box) : undefined
    return async () => {
      letGo?.()
      // The page behind the sign-in window can only take the focus once it has been updated
      await tick()
      // Another window may have opened in the meantime: it keeps the keyboard
      const isFree: boolean = document.activeElement === document.body
      if (isFree && opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  })

  function close() {
    if (canDismiss) dispatch("close")
  }
</script>

<svelte:window on:keydown={({ key }) => key === "Escape" && close()} />

<!-- Only a click that starts and ends on the veil: selecting a text can end beside the window -->
<Overlay
  bind:box
  classes="new-look over-page{isFitted ? ' fitted' : ''}"
  {label}
  on:click={close}
  veilClasses="veil"
  {width}
  windowClasses="box"
>
  <slot />
</Overlay>
