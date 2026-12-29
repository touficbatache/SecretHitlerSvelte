<script lang="ts">
  /**
   * The home page on a computer: the table seen from above, just before a game. Home.svelte shows it
   * in place of its own layout, which is for phones. HomeHand and HomePoster are the two other
   * layouts that were tried: only the design's previews open them.
   */
  import "$lib/design/new_look.css"
  import "$lib/design/desktop.css"
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import Overlay from "$lib/components/Overlay.svelte"
  import roleBack from "$lib/design/art/desktop/table-role-back.webp"
  import logo from "$lib/design/art/logo.svg"
  import type { HomeChoice } from "$lib/design/home_menu"
  import Icon from "$lib/design/Icon.svelte"
  import MenuRow from "$lib/design/MenuRow.svelte"
  import { picturesLoaded } from "$lib/design/pictures"
  import RoleCard from "$lib/design/RoleCard.svelte"
  import WinsBox from "$lib/design/WinsBox.svelte"
  import { currentDevice, isInstallable, needsInstallHint } from "$lib/install"
  import { setNewLook } from "$lib/new_look"
  import type { Wins } from "$lib/wins"

  export let isSignedIn: boolean
  export let name: string = ""
  /** Undefined while they aren't known. */
  export let wins: Wins | undefined = undefined
  export let areWinsLoading: boolean = false
  export let isStreamer: boolean
  export let isSavingStreamer: boolean

  const dispatch: EventDispatcher<{
    toggleStreamer: null
    create: null
    join: null
    choose: HomeChoice
  }> = createEventDispatcher<{
    toggleStreamer: null
    create: null
    join: null
    choose: HomeChoice
  }>()

  // An iPad on its side has this layout too: there, the button opens the steps
  const hasInstallSteps: boolean = needsInstallHint(currentDevice(), false)

  // The switch turns at once, before the server knows, and back if saving failed
  let isStreamerShown: boolean
  $: if (!isSavingStreamer) isStreamerShown = isStreamer

  // The pieces come once all their pictures are there: a card without its picture is a blank one
  let table: HTMLElement
  let isDealt: boolean = false

  onMount(async () => {
    await picturesLoaded(table)
    isDealt = true
  })

  let accountButton: HTMLButtonElement
  let isAccountOpen: boolean = false
  // Signed out from another tab, for example: it has nothing to show any more
  $: if (!isSignedIn) isAccountOpen = false

  function closeAccount() {
    isAccountOpen = false
    accountButton.focus()
  }

  function choose(choice: HomeChoice) {
    isAccountOpen = false
    dispatch("choose", choice)
  }

  function toggleStreamer() {
    if (isSavingStreamer) return
    isStreamerShown = !isStreamerShown
    dispatch("toggleStreamer")
  }
</script>

<svelte:window on:keydown={({ key }) => key === "Escape" && isAccountOpen && closeAccount()} />

<div class="new-look desktop home" class:signed-in={isSignedIn}>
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
    {#if isSignedIn}
      <span class="explained">
        <button
          aria-checked={isStreamerShown}
          aria-describedby="streamer-hint"
          aria-disabled={isSavingStreamer}
          class="entry"
          on:click={toggleStreamer}
          role="switch"
          type="button"
        >
          <Icon name="streamer" />
          <span>Streamer mode<span class="state">: {isStreamerShown ? "on" : "off"}</span></span>
          <span class="toggle" />
        </button>
        <span class="hint" id="streamer-hint" role="tooltip"
          >Hides the game code<br />and your personal info</span
        >
      </span>
    {/if}
    <!-- Beta switch: goes away with today's look -->
    <button
      aria-checked="true"
      class="entry"
      on:click={() => setNewLook(false)}
      role="switch"
      type="button"
    >
      <Icon name="design" /><span>New design<span class="beta">{" (beta)"}</span></span>
      <span class="toggle" />
    </button>
    <!-- End of the beta switch -->
    <button class="entry" on:click={() => choose("rules")} type="button">
      <Icon name="help" />How to play
    </button>
    {#if isSignedIn}
      <button
        bind:this={accountButton}
        aria-expanded={isAccountOpen}
        class="entry"
        on:click={() => (isAccountOpen = !isAccountOpen)}
        type="button"
      >
        <Icon name="account" />My account<i aria-hidden="true" class="caret" />
      </button>
      {#if isAccountOpen}
        <Overlay classes="contents" windowClasses="dropped">
          <div aria-label="My account" class="panel drop" role="group">
            <MenuRow class="plain" icon="account" on:click={() => choose("profile")}>
              My profile
            </MenuRow>
            <MenuRow class="plain" icon="settings" on:click={() => choose("account")}>
              Account settings
            </MenuRow>
            <hr class="dots" />
            <MenuRow class="plain" icon="leave" on:click={() => choose("signOut")}>Sign out</MenuRow
            >
          </div>
        </Overlay>
      {/if}
    {:else}
      <button class="entry" on:click={() => choose("signIn")} type="button">
        <Icon name="account" />Sign in
      </button>
    {/if}
  </nav>

  {#if isAccountOpen}
    <div class="behind" on:click={closeAccount} role="presentation" />
  {/if}

  {#if isSignedIn}
    <div class="wins-place">
      <WinsBox
        falls
        isLoading={areWinsLoading}
        {name}
        on:click={() => choose("profile")}
        size="desktop"
        width={257}
        {wins}
      />
    </div>
  {/if}

  <main>
    <h1><img alt="Secret Hitler" height="308" src={logo} width="438" /></h1>
    {#if !isSignedIn}
      <p class="pitch ts">
        The social deduction board game, online with your friends!
        <span>From 5 to 10 players</span>
      </p>
    {/if}
    <button class="btn big resized create" on:click={() => dispatch("create")} type="button">
      <span class="lines e">Create game</span>
    </button>
    <button class="btn dark big resized join" on:click={() => dispatch("join")} type="button">
      <span class="lines e">Join game</span>
    </button>
  </main>

  {#if $isInstallable || hasInstallSteps}
    <button
      class="btn small dark install"
      on:click={() => dispatch("choose", "install")}
      type="button"
    >
      <Icon name="install" size={20} /><span class="e">Install app</span>
    </button>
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
  .pitch {
    margin: calc(4 * var(--u)) 0 calc(6 * var(--u));
    font-size: calc(23 * var(--u));
    line-height: 1.32;
    text-wrap: balance;
  }
  .pitch > span {
    display: block;
    margin-top: calc(7 * var(--u));
    color: var(--amber);
    font-size: calc(18 * var(--u));
  }
  /* below the medal of the wins, all close together. Lower in a window that is high for its width */
  .signed-in > main {
    top: calc(186 * var(--u));
    justify-content: flex-start;
  }
  .signed-in > main > h1 {
    margin-block: calc(20 * var(--u) + 0.4 * max(0px, 100vh - 900 * var(--u))) calc(40 * var(--u));
  }
  .signed-in > main > .create {
    margin-top: calc(-20 * var(--u));
  }
  /* the frames of the phone, in the units of a computer */
  main > .btn {
    --f: calc(1.1 * var(--u));
    --zoom: tan(atan2(var(--f), 1px));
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
    /* over .behind: while the menu of the account is open, the bar still works */
    z-index: 5;
    left: 0;
    right: 0;
    top: 0;
    height: var(--bar);
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: calc(64 * var(--u));
    padding: 0 var(--left);
  }
  /* after the wins, all with the same space before them */
  .signed-in > nav {
    justify-content: space-between;
    gap: 0;
    padding-left: calc(var(--left) + 257 * var(--u));
  }
  .signed-in > nav::before {
    content: "";
    width: 0;
  }
  @media (max-width: 1023px) {
    nav,
    .signed-in > nav {
      padding-right: 24px;
    }
  }
  /* the texts don't get smaller than 13px: under this width, they are shorter instead */
  @media (max-width: 1099px) {
    .beta {
      display: none;
    }
  }
  @media (max-width: 999px) {
    .state {
      display: none;
    }
  }
  .wins-place {
    --unit: var(--u);
    position: absolute;
    z-index: 6;
    left: calc(var(--left) + 2.4 * var(--u));
    top: 0;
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
  .entry:focus-visible {
    outline: 3px solid var(--focus);
  }
  .entry[aria-expanded="true"] {
    color: var(--amber);
  }
  .caret {
    width: calc(10 * var(--u));
    height: calc(10 * var(--u));
    margin: calc(-5 * var(--u)) calc(2 * var(--u)) 0 calc(3 * var(--u));
    border: solid var(--amber);
    border-width: 0 calc(2.4 * var(--u)) calc(2.4 * var(--u)) 0;
    transform: rotate(45deg);
    transition: transform 0.15s;
  }
  [aria-expanded="true"] > .caret {
    margin-top: calc(5 * var(--u));
    transform: rotate(225deg);
  }
  nav :global(.dropped) {
    position: absolute;
    right: calc(var(--left) - 18 * var(--u));
    top: calc(74 * var(--u));
    width: max(230px, 286 * var(--u));
    /* it grows out of its button */
    transform-origin: top right;
  }
  .panel.drop {
    padding: calc(20 * var(--u)) calc(22 * var(--u)) calc(24 * var(--u));
  }
  .drop > :global(.row.plain) {
    min-height: calc(48 * var(--u));
    font-size: max(14px, 18 * var(--u));
  }
  .explained {
    position: relative;
    display: flex;
  }
  .hint {
    position: absolute;
    left: 50%;
    top: calc(100% + 16 * var(--u));
    transform: translateX(-50%);
    padding: calc(8 * var(--u)) calc(14 * var(--u));
    border-radius: 4px;
    background: var(--dark);
    box-shadow: inset 0 0 0 1.5px #ddcfa5, 0 3px 0 var(--edge), 0 7px 9px rgba(0, 0, 0, 0.6);
    font-size: max(13px, 15 * var(--u));
    line-height: 1.3;
    text-align: center;
    /* in two lines, or it would go under the medal of the wins */
    white-space: nowrap;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s;
  }
  .explained:hover > .hint,
  .explained:focus-within > .hint {
    opacity: 1;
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

  .home > .install {
    position: absolute;
    z-index: 3;
    right: calc(30 * var(--u));
    bottom: calc(30 * var(--u));
  }
  @media (prefers-reduced-motion: reduce) {
    .piece {
      animation: none;
    }
    .piece > :global(.card),
    .entry,
    .caret,
    .hint,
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
