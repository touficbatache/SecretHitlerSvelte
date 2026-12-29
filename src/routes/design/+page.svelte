<script lang="ts">
  /**
   * Every piece of the new look on one page, to check it before the app uses it. No link leads here.
   * It needs neither an account nor the server: see isStandalonePage.
   */
  import "$lib/design/new_look.css"
  import { onMount } from "svelte"

  import { GROUPS, type Piece, type PieceId, PIECES } from "$lib/design/catalogue"
  import Backgrounds from "$lib/design/gallery/Backgrounds.svelte"
  import Boards from "$lib/design/gallery/Boards.svelte"
  import ButtonsAndFields from "$lib/design/gallery/ButtonsAndFields.svelte"
  import Cards from "$lib/design/gallery/Cards.svelte"
  import { anchor, todo } from "$lib/design/gallery/context"
  import Endings from "$lib/design/gallery/Endings.svelte"
  import Foundations from "$lib/design/gallery/Foundations.svelte"
  import Icons from "$lib/design/gallery/Icons.svelte"
  import PanelsAndLabels from "$lib/design/gallery/PanelsAndLabels.svelte"
  import Players from "$lib/design/gallery/Players.svelte"
  import Switch from "$lib/design/Switch.svelte"

  let scroller: HTMLElement
  let isTodoOnly: boolean = false

  $: missing = PIECES.filter((piece) => isMissing(piece, $todo))
  $: unfinished = PIECES.filter((piece) => $todo[piece.id]?.length).length - missing.length

  function isMissing(
    piece: Piece & { id: PieceId },
    left: Partial<Record<PieceId, readonly string[]>>,
  ): boolean {
    return left[piece.id]?.length === piece.variants.length
  }

  // The page scrolls inside itself, because the app's own doesn't: the keyboard must start there
  onMount(() => scroller.focus({ preventScroll: true }))
</script>

<svelte:head>
  <title>New look</title>
  <meta content="noindex" name="robots" />
</svelte:head>

<div bind:this={scroller} class="new-look page" class:todo-only={isTodoOnly} tabindex="-1">
  <div class="quilt back" />
  <header>
    <h1 class="e ts">The new look</h1>
    <p>
      Every piece the new design uses, and nothing else. Tap, type and press: buttons, fields, cards
      and boards react. Sizes are those of the files.
    </p>
    <p>
      <b>{PIECES.length - missing.length} of {PIECES.length} pieces</b> are here{#if unfinished > 0},
        {unfinished}
        of them without all their versions{/if}.
      {#if missing.length > 0}{missing.length} are still to be drawn.{/if}
    </p>
    {#if missing.length + unfinished > 0}
      <div class="filter">
        <Switch bind:on={isTodoOnly} label="Only what is still to do" /> Only what is still to do
      </div>
    {/if}
  </header>

  <nav aria-label="Groups">
    {#each GROUPS as group}
      <a href="#{anchor(group)}">
        {group}
        <small>{PIECES.filter((piece) => piece.group === group).length}</small>
      </a>
    {/each}
  </nav>

  <main>
    <Foundations />
    <Icons />
    <ButtonsAndFields />
    <PanelsAndLabels />
    <Players />
    <Cards />
    <Boards />
    <Backgrounds />
    <Endings />
  </main>
</div>

<style>
  /* Over the app's frame, which stays around every page */
  .page {
    position: fixed;
    z-index: 0;
    inset: 0;
    overflow: hidden auto;
    outline: none;
    background: var(--page);
    scroll-behavior: smooth;
  }

  .back {
    position: fixed;
    z-index: -1;
    inset: 0;
  }

  /* The cards that fly in the movements are placed in it */
  main {
    position: relative;
  }
  header,
  main {
    max-width: 1240px;
    margin: 0 auto;
    padding: 0 20px;
  }

  header {
    padding-top: 44px;
    padding-bottom: 24px;
  }

  h1 {
    margin: 0 0 12px;
    font-size: clamp(42px, 9vw, 64px);
  }

  header p {
    max-width: 60ch;
    margin: 0 0 10px;
    color: var(--sand);
    line-height: 1.45;
  }

  header b {
    color: var(--amber);
    font-weight: inherit;
  }

  .filter {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 18px;
  }

  nav {
    position: sticky;
    z-index: 10;
    top: 0;
    display: flex;
    gap: 4px;
    padding: 8px max(12px, 50% - 608px);
    overflow-x: auto;
    border-bottom: 1px solid rgba(205, 191, 152, 0.25);
    background: rgba(13, 13, 13, 0.95);
    scrollbar-width: none;
  }

  nav a {
    flex: none;
    padding: 11px 12px;
    border-radius: 4px;
    font-size: 15px;
  }

  nav a:hover {
    background: var(--dark);
  }

  nav a:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  nav small {
    color: var(--mute);
    font-size: 12px;
  }

  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 64px;
    padding-top: 36px;
    padding-bottom: 90px;
  }

  .todo-only :global(article.complete) {
    display: none;
  }

  @media (max-width: 480px) {
    header,
    main {
      padding-left: 12px;
      padding-right: 12px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .page {
      scroll-behavior: auto;
    }
  }
</style>
