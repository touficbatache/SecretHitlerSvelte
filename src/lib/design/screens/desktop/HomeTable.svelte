<script lang="ts">
  /**
   * The home page on a computer: the table seen from above, just before a game. Home.svelte shows it
   * in place of its own layout, which is for phones. HomeHand and HomePoster are the two other
   * layouts that were tried: only the design's previews open them.
   */
  import "$lib/design/new_look.css"
  import "$lib/design/desktop.css"
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import roleBack from "$lib/design/art/desktop/table-role-back.webp"
  import logo from "$lib/design/art/logo.svg"
  import Icon, { type IconName } from "$lib/design/Icon.svelte"
  import RoleCard from "$lib/design/RoleCard.svelte"
  import TextField from "$lib/design/TextField.svelte"
  import { canInstall, currentDevice, needsInstallHint } from "$lib/install"
  import { isInstallHintDismissed, rememberInstallHintDismissed } from "$lib/local_session"
  import { cleanNickname } from "$lib/nickname"

  type MenuChoice = "history" | "rules" | "about" | "install" | "account" | "signOut"

  export let name: string = ""
  export let savedName: string | undefined
  export let nameError: string
  export let isSavingName: boolean
  export let isStreamer: boolean
  export let isSavingStreamer: boolean

  const dispatch: EventDispatcher<{
    save: null
    toggleStreamer: null
    create: null
    join: null
    choose: MenuChoice
  }> = createEventDispatcher<{
    save: null
    toggleStreamer: null
    create: null
    join: null
    choose: MenuChoice
  }>()

  /** The menu, after its first two lines. */
  const ENTRIES: { choice: MenuChoice; icon: IconName; text: string }[] = [
    { choice: "rules", icon: "help", text: "How to play" },
    { choice: "about", icon: "info", text: "About" },
    { choice: "install", icon: "install", text: "Install app" },
    { choice: "account", icon: "account", text: "My account" },
    { choice: "signOut", icon: "leave", text: "Sign out" },
  ]
  // The menu is always there, and the browser can say later that it can install the app
  let isInstallable: boolean = canInstall()
  $: entries = ENTRIES.filter(({ choice }) => choice !== "install" || isInstallable)

  // An iPad on its side has this layout too
  let isTipVisible: boolean = needsInstallHint(currentDevice(), isInstallHintDismissed())

  // The switch turns at once, before the server knows, and back if saving failed
  let isStreamerShown: boolean
  $: if (!isSavingStreamer) isStreamerShown = isStreamer

  // The pieces come once all their pictures are there: a card without its picture is a blank one
  let table: HTMLElement
  let isDealt: boolean = false

  onMount(() => {
    // After app.html, which keeps the event for install.ts
    const events: string[] = ["beforeinstallprompt", "appinstalled"]
    for (const event of events) window.addEventListener(event, checkInstall)
    return () => {
      for (const event of events) window.removeEventListener(event, checkInstall)
    }
  })

  onMount(async () => {
    const styles: string[] = [...table.querySelectorAll("*")].flatMap((piece) =>
      [undefined, "::before", "::after"].map((part) => {
        const { backgroundImage, content }: CSSStyleDeclaration = getComputedStyle(piece, part)
        return backgroundImage + content
      }),
    )
    const urls: Set<string> = new Set(
      styles.flatMap((style) => [...style.matchAll(/url\("(.+?)"\)/g)].map(([, url]) => url)),
    )
    const pictures: Promise<void>[] = [...urls].map((url) => {
      const picture: HTMLImageElement = new Image()
      picture.src = url
      return picture.decode()
    })
    await Promise.allSettled(pictures)
    isDealt = true
  })

  function checkInstall() {
    isInstallable = canInstall()
  }

  function choose(choice: MenuChoice) {
    dispatch("choose", choice)
    // The browser's window only opens once: the button goes away
    checkInstall()
  }

  function toggleStreamer() {
    if (isSavingStreamer) return
    isStreamerShown = !isStreamerShown
    dispatch("toggleStreamer")
  }

  function hideTip() {
    isTipVisible = false
    rememberInstallHintDismissed()
  }
</script>

<div class="new-look desktop home">
  <!-- Only to look at. The size of a piece is --n, in the units of desktop.css -->
  <div bind:this={table} aria-hidden="true" class="table" class:dealt={isDealt}>
    <div class="piece board-piece liberal-board"><div class="board liberal" /></div>
    <div class="piece board-piece fascist-board"><div class="board fascist p56" /></div>
    <div class="piece policies"><div class="card policy-back pile" /></div>
    <div class="piece nein"><div class="card ballot-nein" /></div>
    <div class="piece ja"><div class="card ballot-ja" /></div>
    <div class="piece membership"><div class="card member-back" /></div>
    <div class="piece role-back"><div class="card" style="--art: url({roleBack})" /></div>
    <div class="piece role"><RoleCard character="hitler" width="var(--wide)" /></div>
  </div>
  <div class="light" />

  <nav aria-label="Menu">
    <div class="band"><div class="strip" /></div>
    <button class="entry" on:click={() => dispatch("choose", "history")} type="button">
      <Icon name="list" />Game history
    </button>
    <button
      aria-checked={isStreamerShown}
      aria-disabled={isSavingStreamer}
      class="entry"
      on:click={toggleStreamer}
      role="switch"
      type="button"
    >
      <Icon name="streamer" />
      <span class="mode">Streamer mode: {isStreamerShown ? "on" : "off"}</span>
      <span class="toggle" />
    </button>
    {#each entries as { choice, icon, text } (choice)}
      <button class="entry" on:click={() => choose(choice)} type="button">
        <Icon name={icon} />{text}
      </button>
    {/each}
  </nav>

  <main>
    <h1><img alt="Secret Hitler" height="308" src={logo} width="438" /></h1>
    <div class="nickname">
      <label class="ts" for="nickname">Your nickname</label>
      <TextField
        bind:value={name}
        clean={cleanNickname}
        disabled={isSavingName}
        error={nameError}
        id="nickname"
        on:save={() => dispatch("save")}
        saved={savedName ?? ""}
      />
    </div>
    <button class="btn big create" on:click={() => dispatch("create")} type="button">
      <span class="lines e">Create game</span>
    </button>
    <button class="btn dark big join" on:click={() => dispatch("join")} type="button">
      <span class="lines e">Join game</span>
    </button>
  </main>

  {#if isTipVisible}
    <div class="tip">
      <span>Tap Share, then “Add to Home Screen”, to play it like an app.</span>
      <button aria-label="Hide this tip" on:click={hideTip} type="button">
        <Icon name="close" size={18} />
      </button>
    </div>
  {/if}
</div>

<style>
  /* --left: where the menu, the logo and the play block all start */
  .home {
    --bar: calc(66 * var(--u));
    --more: max(0px, 100vw - 1440 * var(--u));
    --left: calc(84 * var(--u) + 0.3 * var(--more));
    position: relative;
    isolation: isolate;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--page) url($lib/design/art/frames/quilt.svg) center top / calc(168 * var(--u))
      calc(168 * var(--u));
  }

  /* ---------- the table ---------- */
  /* 1440 x 800, in the middle of the height. The pieces go on past its edges */
  .table {
    position: absolute;
    z-index: 0;
    left: calc(0.45 * var(--more));
    top: calc(50% - 400 * var(--u));
    width: calc(1440 * var(--u));
    height: calc(800 * var(--u));
  }
  /* not "display: none", or the pictures would only start to load once the pieces are shown */
  .table:not(.dealt) {
    opacity: 0;
  }
  .table:not(.dealt) > .piece {
    animation: none;
  }
  /* --x and --y are the middle of a piece */
  .piece {
    --wide: calc(var(--n) * var(--u));
    position: absolute;
    left: calc(var(--x) * var(--u));
    top: calc(var(--y) * var(--u));
    width: var(--wide);
    transform: translate(-50%, -50%) rotate(var(--turn));
    --glow: 0 calc(26 * var(--u)) calc(34 * var(--u)) rgba(0, 0, 0, 0.5);
    animation: deal 0.7s var(--wait, 0s) cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
  }
  .piece > :global(.card) {
    --w: var(--wide);
    transition: translate 0.2s;
  }
  /* a card has its own --u: see cards.css */
  .piece:hover > :global(.card) {
    translate: 0 calc(-4 * var(--u));
  }
  .board-piece {
    filter: brightness(var(--lit, 0.78)) drop-shadow(0 calc(16 * var(--u)) calc(22 * var(--u)) #000);
  }
  @keyframes deal {
    from {
      opacity: 0;
      translate: calc(180 * var(--u)) calc(60 * var(--u));
    }
  }
  .liberal-board {
    --n: 920;
    --x: 1190;
    --y: 250;
    --turn: 4deg;
  }
  .fascist-board {
    --n: 980;
    --x: 1151;
    --y: 712;
    --turn: -5deg;
    --wait: 0.05s;
    --lit: 0.9;
  }
  .policies {
    --n: 172;
    --x: 1326;
    --y: 442;
    --turn: 8deg;
    --wait: 0.12s;
  }
  .policies .pile {
    --n: 10;
  }
  .nein {
    --n: 236;
    --x: 1150;
    --y: 566;
    --turn: 9deg;
    --wait: 0.18s;
  }
  .ja {
    --n: 236;
    --x: 1106;
    --y: 390;
    --turn: -8deg;
    --wait: 0.24s;
  }
  .membership {
    --n: 250;
    --x: 776;
    --y: 662;
    --turn: -18deg;
    --wait: 0.2s;
  }
  .role-back {
    --n: 250;
    --x: 903;
    --y: 676;
    --turn: 9deg;
    --wait: 0.26s;
  }
  .role {
    --n: 304;
    --x: 822;
    --y: 404;
    --turn: -5deg;
    --wait: 0.34s;
  }
  /* the same picture, sharp at this size */
  .role :global(img:first-child) {
    content: url($lib/design/art/desktop/poster-hitler.webp);
  }
  .light {
    position: absolute;
    z-index: 1;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(
        ellipse 62% 70% at 56% 52%,
        rgba(255, 214, 150, 0.2),
        rgba(255, 214, 150, 0)
      ),
      radial-gradient(ellipse 78% 92% at 56% 52%, rgba(0, 0, 0, 0) 54%, rgba(0, 0, 0, 0.62));
  }

  /* ---------- logo and play block ---------- */
  main {
    position: absolute;
    z-index: 2;
    left: var(--left);
    top: var(--bar);
    bottom: 0;
    width: calc(396 * var(--u));
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: calc(20 * var(--u));
  }
  h1 {
    line-height: 0;
    margin-bottom: calc(-10 * var(--u));
  }
  h1 img {
    width: calc(424 * var(--u));
    max-width: none;
    margin-left: calc(-6 * var(--u));
    height: auto;
  }
  label {
    display: block;
    margin: 0 0 calc(7 * var(--u));
    font-size: calc(20 * var(--u));
    line-height: 1.25;
  }
  .nickname :global(.field) {
    height: calc(62 * var(--u));
  }
  .nickname :global(.field input) {
    padding: calc(2 * var(--u)) calc(22 * var(--u)) 0;
    font-size: calc(31 * var(--u));
  }
  .nickname :global(.field > .stamp),
  .nickname :global(.field > .btn) {
    width: calc(44 * var(--u));
    height: calc(44 * var(--u));
    margin-right: calc(12 * var(--u));
  }
  .nickname :global(.field .i) {
    --is: calc(23 * var(--u)) !important;
  }
  .nickname :global(.field ~ .error) {
    margin: calc(9 * var(--u)) 0 0;
    font-size: max(13px, 17 * var(--u));
  }
  /* the frames of the phone, in the units of a computer */
  main > .btn {
    --f: calc(1.1 * var(--u));
    --wid: calc(24 * var(--f)) calc(24 * var(--f)) calc(32 * var(--f));
    --out: calc(2 * var(--f)) calc(2 * var(--f)) calc(10 * var(--f));
    --mid: calc(20 * var(--f));
    --at: calc(8 * var(--f));
    --d: calc(6 * var(--f));
    min-height: calc(76 * var(--u));
    padding: 0 calc(16 * var(--u));
    font-size: calc(36 * var(--u));
    transition: transform 0.15s, filter 0.15s;
  }
  main > .btn:hover:not(:active) {
    transform: translateY(calc(-2 * var(--u)));
  }
  main > .btn.join {
    --at: calc(16.8 * var(--f));
  }
  .lines::before,
  .lines::after {
    max-width: calc(58 * var(--u));
    height: calc(13.4 * var(--u));
    mask-size: calc(58 * var(--u)) calc(13.4 * var(--u));
  }

  /* ---------- menu ---------- */
  nav {
    position: absolute;
    z-index: 3;
    left: 0;
    right: 0;
    top: 0;
    height: var(--bar);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 var(--left);
  }
  .band {
    position: absolute;
    z-index: -1;
    inset: 0;
    filter: drop-shadow(0 calc(5 * var(--u)) calc(7 * var(--u)) rgba(0, 0, 0, 0.6));
  }
  /* its teeth are drawn at the top */
  .band > .strip {
    height: 100%;
    padding: 0;
    background: var(--strip) 0 0 / calc(30 * var(--u)) calc(16 * var(--u)) repeat-x,
      linear-gradient(var(--bed), var(--bed)) 0 calc(15.5 * var(--u)) no-repeat;
    transform: scaleY(-1);
  }
  .entry {
    display: flex;
    align-items: center;
    gap: calc(9 * var(--u));
    height: calc(40 * var(--u));
    margin: calc(-8 * var(--u)) calc(-10 * var(--u)) 0;
    padding: 0 calc(10 * var(--u));
    border-radius: calc(4 * var(--u));
    font-size: max(13px, 17 * var(--u));
    white-space: nowrap;
    cursor: pointer;
    transition: color 0.15s;
  }
  .entry :global(.i) {
    --is: calc(22 * var(--u)) !important;
    color: var(--amber);
  }
  .entry:hover {
    color: var(--amber);
  }
  .entry:focus-visible,
  .tip > button:focus-visible {
    outline: 3px solid var(--focus);
  }
  .toggle {
    width: calc(50 * var(--u));
    height: calc(27 * var(--u));
  }
  .toggle::after {
    left: calc(5 * var(--u));
    top: calc(5 * var(--u));
    width: calc(20 * var(--u));
    height: calc(17 * var(--u));
  }
  [aria-checked="true"] > .toggle::after {
    transform: translateX(calc(20 * var(--u)));
  }

  .tip {
    position: absolute;
    z-index: 3;
    right: calc(30 * var(--u));
    bottom: calc(30 * var(--u));
    display: flex;
    align-items: center;
    padding: 3px 0 3px 16px;
    border-radius: 4px;
    background: var(--dark);
    box-shadow: inset 0 0 0 1.5px #ddcfa5, 0 3px 0 var(--edge), 0 7px 9px rgba(0, 0, 0, 0.6);
    font-size: max(15px, 16 * var(--u));
  }
  .tip > button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    color: var(--amber);
  }

  @media (prefers-reduced-motion: reduce) {
    .piece {
      animation: none;
    }
    .piece > :global(.card),
    .entry,
    main > .btn {
      transition: none;
    }
    main > .btn:hover:not(:active) {
      transform: none;
    }
    .piece:hover > :global(.card) {
      translate: none;
    }
  }
</style>
