<script lang="ts">
  /** A long text in a window (How to play, About): it scrolls, its title and its cross stay. */
  import { afterUpdate, createEventDispatcher, type EventDispatcher } from "svelte"

  import Over from "$lib/design/screens/Over.svelte"
  import Window from "$lib/design/Window.svelte"

  export let title: string
  /** This text was opened from another one. */
  export let hasBack: boolean = false

  const dispatch: EventDispatcher<{ back: null; close: null }> = createEventDispatcher<{
    back: null
    close: null
  }>()

  // Another text in the same window starts from its first line. The button that opened it may be
  // gone, so the keyboard goes to the text.
  let text: HTMLElement
  let shownTitle: string = title
  afterUpdate(() => {
    if (title === shownTitle) return
    shownTitle = title
    text.scrollTop = 0
    text.focus()
  })
</script>

<Over isFitted label={title} on:close={() => dispatch("close")} width={680}>
  <div class="frame">
    <Window
      canGoBack={hasBack}
      on:back={() => dispatch("back")}
      on:close={() => dispatch("close")}
      {title}
    >
      <!-- It can be scrolled from the keyboard -->
      <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
      <div bind:this={text} aria-label={title} class="reading text" role="region" tabindex="0">
        <slot />
      </div>
    </Window>
  </div>
</Over>

<style>
  .frame {
    display: flex;
    min-height: 0;
  }
  .frame > :global(.window) {
    display: flex;
    flex-direction: column;
    width: 100%;
    min-height: 0;
    padding-bottom: 20px;
  }
  .frame > :global(.window > :is(h2, .dots)) {
    flex: none;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 22px;
    min-height: 0;
    margin: 0 -8px;
    padding: 16px 8px 10px;
    overflow: hidden auto;
    overscroll-behavior: contain;
    outline-offset: -2px;
  }
  .text > :global(p) {
    margin: 0;
  }
  @media (max-width: 899px) {
    .frame > :global(.window) {
      padding-inline: 20px;
    }
    .text {
      font-size: 17px;
    }
  }
  /* The texts are the same as in today's look, which gives them its own colours */
  .text :global(h3) {
    color: var(--amber);
    font: var(--weight) 24px/1.05 var(--title-font);
  }
  .text :global(strong) {
    color: var(--amber);
    font-weight: inherit;
  }
  .text :global(a) {
    color: var(--amber);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .text :global(.last) {
    padding-top: 18px;
    border-top: 1.5px dotted rgba(205, 191, 152, 0.6);
  }
  .text :global(.last > button) {
    min-height: 44px;
    color: var(--amber);
    text-underline-offset: 3px;
  }
  .text :global(th) {
    font-weight: inherit;
  }
  .text :global(:is(th, td)) {
    height: 35px;
  }
  .text :global(tr:first-child) {
    color: var(--amber);
  }
  .text :global(tr + tr) {
    border-top: 1.5px dotted rgba(205, 191, 152, 0.6);
  }
  .text :global(ul > li:has(> ul)) {
    border: 1.5px dotted rgba(205, 191, 152, 0.45);
    border-radius: 3px;
    background: var(--field);
  }
  .text :global(ul > li[aria-current]) {
    border: 2px solid var(--red);
    background: var(--red2);
  }
</style>
