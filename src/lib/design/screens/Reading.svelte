<script lang="ts">
  /** A long text in a window (How to play, About): it scrolls, its title and its cross stay. */
  import { afterUpdate, createEventDispatcher, type EventDispatcher } from "svelte"

  import Over from "$lib/design/screens/Over.svelte"
  import Window from "$lib/design/Window.svelte"

  export let title: string
  /** This text was opened from another one. */
  export let hasBack: boolean = false
  /** How to play: its drawings are under each text, or beside it when there is room. */
  export let isDrawn: boolean = false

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

<Over isFitted label={title} on:close={() => dispatch("close")} width={isDrawn ? 1000 : 680}>
  <div class="frame" class:roomy={isDrawn}>
    <Window
      canGoBack={hasBack}
      on:back={() => dispatch("back")}
      on:close={() => dispatch("close")}
      {title}
    >
      <!-- It can be scrolled from the keyboard -->
      <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
      <div
        bind:this={text}
        aria-label={title}
        class="reading text"
        class:drawn={isDrawn}
        role="region"
        tabindex="0"
      >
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
  /* The texts are the same as in the old look, which gives them its own colours */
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
  .text :global(.of-game) {
    background: var(--red2);
  }

  /* ---------- How to play (Rules.svelte) ---------- */
  .drawn {
    gap: 26px;
    line-height: 24px;
  }
  .drawn :global(h3) {
    font-size: 27px;
  }
  .drawn :global(:is(section, .beside, .words, .wins)) {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .drawn :global(p) {
    margin: 0;
    text-wrap: pretty;
  }
  /* the steps of a round: large numbers, without a margin */
  .drawn :global(ol) {
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding: 0;
    list-style: none;
    counter-reset: step;
  }
  .drawn :global(ol > li) {
    display: flex;
    flex-direction: column;
    gap: 12px;
    counter-increment: step;
  }
  .drawn :global(ol strong)::before {
    content: counter(step);
    margin-right: 9px;
    font: var(--weight) 26px/20px var(--title-font);
  }
  .drawn :global(.teams .role) {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .drawn :global(.teams tr > :first-child) {
    width: 106px;
  }
  .drawn :global(.teams :is(th, td)) {
    height: 38px;
  }
  .drawn :global(.power-table td) {
    height: 44px;
  }
  .drawn :global(.powers) {
    display: grid;
    padding: 0;
    gap: 0 48px;
    list-style: none;
  }
  .drawn :global(.powers > li) {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 12px 0;
    border-top: 1.5px dotted rgba(205, 191, 152, 0.3);
  }
  /* on the narrowest phones, more room for the text */
  .drawn :global(.powers > li > .drawing) {
    width: 24vw;
  }
  .drawn :global(.links) {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  @media (min-width: 1000px) {
    .roomy > :global(.window) {
      padding-inline: 40px;
    }
  }
  @media (min-width: 768px) {
    .drawn {
      gap: 40px;
      font-size: 17.5px;
      line-height: 26px;
    }
    .drawn :global(h3) {
      font-size: 29px;
    }
    .drawn :global(section:not(.beside)) {
      gap: 20px;
    }
    .drawn :global(.words) {
      gap: 14px;
    }
    .drawn :global(.beside) {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 318px;
      gap: 14px 48px;
      align-items: center;
    }
    /* the text goes on after the drawing, which stays beside both parts */
    .drawn :global(.beside.around > .drawing) {
      grid-area: 1 / 2 / span 2;
    }
    .drawn :global(.beside.around > .words) {
      align-self: end;
    }
    .drawn :global(.beside.around > p) {
      align-self: start;
    }
    /* level with the table rather than with the title */
    .drawn :global(.beside.level) {
      align-items: start;
    }
    .drawn :global(.beside.level > .drawing) {
      margin-top: 46px;
    }
    .drawn :global(.wins) {
      display: grid;
      grid-template: auto auto / 1fr 1fr;
      grid-auto-flow: column;
      gap: 18px 48px;
    }
    .drawn :global(.powers) {
      grid-template-columns: 1fr 1fr;
    }
    .drawn :global(.powers > li) {
      padding: 18px 0;
    }
    .drawn :global(.links) {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding-top: 10px;
      border-top: 1.5px dotted rgba(205, 191, 152, 0.6);
    }
    .drawn :global(.links > a) {
      align-self: center;
    }
    .drawn :global(.links > .last) {
      padding: 0;
      border: 0;
    }
  }
</style>
