<script lang="ts">
  /**
   * What every window over a page is made of: it opens and closes the same way everywhere, however
   * it is taken off the page. Don't show a window without it: see "Windows" in docs/new-look.md.
   */
  import { onDestroy } from "svelte"

  import { dim, playClosing, pop } from "$lib/overlay_transitions"

  /** Where it is, and how it holds the window. */
  export let classes: string
  export let windowClasses: string = ""
  /** What darkens the page behind the window. Left out when nothing does. */
  export let veilClasses: string | undefined = undefined
  /** What the window is, for people who can't see it. */
  export let label: string | undefined = undefined
  /** The widest the window can be, in pixels. */
  export let width: number | undefined = undefined
  /** The window itself. */
  export let box: HTMLElement | undefined = undefined

  let overlay: HTMLElement | undefined

  // Not an "out:" or a "transition:", which would keep the page around it: see playClosing
  onDestroy(() => {
    if (overlay !== undefined) playClosing(overlay)
  })
</script>

<!-- "global": a window also opens this way when it comes with what is around it, an {#await} for
  example. By default, Svelte then shows it at once. -->
<div bind:this={overlay} class="z-max {classes}">
  {#if veilClasses !== undefined}
    <div class={veilClasses} on:click role="presentation" in:dim|global />
  {/if}
  <!-- A dialog takes the focus when it opens -->
  <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
  <div
    bind:this={box}
    aria-label={label}
    aria-modal={label === undefined ? undefined : "true"}
    class={windowClasses}
    role={label === undefined ? undefined : "dialog"}
    style:max-width={width === undefined ? undefined : `${width}px`}
    tabindex={label === undefined ? undefined : -1}
    in:pop|global
  >
    <slot />
  </div>
</div>
