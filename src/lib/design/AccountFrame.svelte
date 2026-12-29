<script lang="ts">
  /**
   * What My profile, what opens from it and Account settings are in: a window on a computer, and a
   * whole page on a phone.
   */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Icon from "$lib/design/Icon.svelte"

  export let title: string
  export let isPage: boolean = false
  /** Whether screen readers start from its title. Not in the gallery, which has several. */
  export let takesFocus: boolean = false

  /** Opened from another window: a button goes back to it. On a phone, the page always has one. */
  export let hasBack: boolean = false
  /** On a computer, what is in it is side by side. */
  export let isWide: boolean = false

  const dispatch: EventDispatcher<{ back: null; close: null }> = createEventDispatcher<{
    back: null
    close: null
  }>()

  function takeFocus(heading: HTMLElement) {
    if (takesFocus) heading.focus()
  }
</script>

<section aria-label={title} class={isPage ? "quilt whole" : "panel window"}>
  {#if isPage}
    <header>
      <button
        aria-label="Back"
        class="stamp"
        on:click={() => dispatch(hasBack ? "back" : "close")}
        type="button"
      >
        <Icon name="back" size={24} />
      </button>
      <h1 class="e ts" tabindex="-1" use:takeFocus>{title}</h1>
    </header>
  {:else}
    <h1 class="e ts" tabindex="-1" use:takeFocus>{title}</h1>
    <hr class="dots" />
  {/if}
  <div class="mine" class:side-by-side={isWide && !isPage}><slot /></div>
  {#if !isPage}
    {#if hasBack}
      <button aria-label="Back" class="stamp to" on:click={() => dispatch("back")} type="button">
        <Icon name="back" size={22} />
      </button>
    {/if}
    <button aria-label="Close" class="stamp close" on:click={() => dispatch("close")} type="button">
      <Icon name="close" size={22} />
    </button>
  {/if}
</section>

<style>
  h1 {
    outline: 0;
    text-align: center;
  }
  .window > h1 {
    padding: 0 20px 10px;
    font-size: min(30px, 7.6vw);
    line-height: 1.15;
  }
  .window > .mine {
    margin-top: 26px;
  }

  /* ---------- a page, on a phone ---------- */
  .whole {
    position: relative;
    box-sizing: border-box;
    min-height: 100%;
    padding: env(safe-area-inset-top) env(safe-area-inset-right)
      calc(32px + env(safe-area-inset-bottom)) env(safe-area-inset-left);
  }
  header {
    display: flex;
    align-items: center;
    padding: 14px 16px 8px;
  }
  /* the title in the middle of the page, and not of what the button leaves */
  header::after {
    content: "";
    flex: none;
    width: 48px;
  }
  header > h1 {
    flex: 1;
    min-width: 0;
    color: var(--amber);
    font-size: min(33px, 8.6vw);
    white-space: nowrap;
  }
  .whole > .mine {
    --gap: 20px;
    max-width: 440px;
    margin: 0 auto;
    padding: 24px 16px 0;
  }

  /* ---------- both ---------- */
  .mine {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap, 16px);
  }
  @media (min-width: 900px) {
    .side-by-side {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0 36px;
      padding: 4px 14px 0;
    }
  }
  .to {
    position: absolute;
    left: 14px;
    top: 10px;
  }
  .mine :global(.btn) {
    min-height: 54px;
    padding: 8px 10px;
    font-size: min(24px, 6.4vw);
  }
</style>
