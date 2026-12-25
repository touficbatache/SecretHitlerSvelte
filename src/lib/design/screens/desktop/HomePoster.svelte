<script lang="ts">
  /**
   * The home page on a computer: a poster. The liberals on the left and the fascists on the right,
   * the logo and the play ticket between them, and the menu as a line along the bottom.
   * Same props and events as Home.svelte.
   */
  import "$lib/design/new_look.css"
  import "$lib/design/desktop.css"
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import frog from "$lib/design/art/desktop/poster-fascist-frog.webp"
  import snake from "$lib/design/art/desktop/poster-fascist-snake.webp"
  import hitler from "$lib/design/art/desktop/poster-hitler.webp"
  import liberal1 from "$lib/design/art/desktop/poster-liberal-1.webp"
  import liberal5 from "$lib/design/art/desktop/poster-liberal-5.webp"
  import liberal6 from "$lib/design/art/desktop/poster-liberal-6.webp"
  import logo from "$lib/design/art/logo.svg"
  import { type Character, roleName, teamOf } from "$lib/design/characters"
  import Icon, { type IconName } from "$lib/design/Icon.svelte"
  import TextField from "$lib/design/TextField.svelte"
  import { canInstall, currentDevice, needsInstallHint } from "$lib/install"
  import { isInstallHintDismissed, rememberInstallHintDismissed } from "$lib/local_session"
  import { cleanNickname } from "$lib/nickname"

  type MenuChoice = "history" | "rules" | "about" | "install" | "account" | "signOut"

  interface PosterCard {
    readonly character: Character
    readonly picture: string
    readonly place: "outer" | "inner" | "front"
  }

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

  const TEAMS: readonly { side: "left" | "right"; cards: readonly PosterCard[] }[] = [
    {
      side: "left",
      cards: [
        { character: "liberal_1", picture: liberal1, place: "outer" },
        { character: "liberal_5", picture: liberal5, place: "inner" },
        { character: "liberal_6", picture: liberal6, place: "front" },
      ],
    },
    {
      side: "right",
      cards: [
        { character: "fascist_frog", picture: frog, place: "outer" },
        { character: "fascist_snake", picture: snake, place: "inner" },
        { character: "hitler", picture: hitler, place: "front" },
      ],
    },
  ]

  /** The menu, without the switch, which comes second. */
  const ENTRIES: readonly { choice: MenuChoice; icon: IconName; text: string }[] = [
    { choice: "rules", icon: "help", text: "How to play" },
    { choice: "about", icon: "info", text: "About" },
    { choice: "install", icon: "install", text: "Install app" },
    { choice: "account", icon: "account", text: "My account" },
    { choice: "signOut", icon: "leave", text: "Sign out" },
  ]

  let isTipVisible: boolean = needsInstallHint(currentDevice(), isInstallHintDismissed())
  let hasInstall: boolean = canInstall()

  // The switch turns at once, before the server knows
  let isStreamerShown: boolean
  $: isStreamerShown = isStreamer

  // A browser may offer to install the app a little after the page has opened, and only once
  function lookForInstall() {
    setTimeout(() => (hasInstall = canInstall()))
  }

  function choose(choice: MenuChoice) {
    dispatch("choose", choice)
    if (choice === "install") lookForInstall()
  }

  function toggleStreamer() {
    isStreamerShown = !isStreamerShown
    dispatch("toggleStreamer")
  }

  function hideTip() {
    isTipVisible = false
    rememberInstallHintDismissed()
  }
</script>

<svelte:window on:beforeinstallprompt={lookForInstall} />

<div class="new-look desktop">
  <div class="home">
    <div aria-hidden="true" class="scene">
      <div class="rays blue" />
      <div class="half"><div class="rays red" /></div>
      <i class="shade" />
      <i class="seam" />
      {#each TEAMS as { side, cards } (side)}
        <div class="team-side {side}">
          <i class={side === "left" ? "column" : "sword"} />
          {#each cards as { character, picture, place } (character)}
            <div class="place {place}">
              <div class="card" class:fascist-role={teamOf(character) === "fascist"}>
                <img alt="" src={picture} />
                <small>Your secret role</small>
                <b>{roleName(character)}</b>
              </div>
            </div>
          {/each}
        </div>
      {/each}
    </div>

    {#if isTipVisible}
      <div class="tip">
        <span>Tap Share, then “Add to Home Screen”, to play it like an app.</span>
        <button aria-label="Hide this tip" on:click={hideTip} type="button">
          <Icon name="close" size={18} />
        </button>
      </div>
    {/if}

    <main>
      <h1><img alt="Secret Hitler" height="308" src={logo} width="438" /></h1>
      <div class="panel ticket" class:failed={nameError !== ""}>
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
        <hr class="dots" />
        <div class="play">
          <button class="btn big" on:click={() => dispatch("create")} type="button">
            <span class="lines e">Create game</span>
          </button>
          <button class="btn dark big" on:click={() => dispatch("join")} type="button">
            <span class="e">Join game</span>
          </button>
        </div>
      </div>
    </main>

    <nav aria-label="Menu" class="strip dotted bar">
      <button class="entry" on:click={() => choose("history")} type="button">
        <Icon name="list" /><span>Game history</span>
      </button>
      <button
        aria-checked={isStreamerShown}
        class="entry"
        disabled={isSavingStreamer}
        on:click={toggleStreamer}
        role="switch"
        type="button"
      >
        <Icon name="streamer" />
        <span class="mode">Streamer mode: {isStreamerShown ? "on" : "off"}</span>
        <span class="toggle" />
      </button>
      {#each ENTRIES as { choice, icon, text } (choice)}
        {#if choice !== "install" || hasInstall}
          <button class="entry" on:click={() => choose(choice)} type="button">
            <Icon name={icon} /><span>{text}</span>
          </button>
        {/if}
      {/each}
    </nav>
  </div>
</div>

<style>
  .new-look {
    width: 100%;
    height: 100%;
    background: var(--page);
  }
  .home {
    /* a card has a --u of its own, so the size of the window goes by another name here */
    --p: min(var(--u), 100vw / 1440);
    --bar: calc(76 * var(--p));
    /* where the rays start, and where the line between the two teams passes */
    --from: 0.37;
    /* how far that line leans: the tangent of 11 degrees */
    --lean: 0.1944;
    /* the ticket, the air around it, and the frame of the page */
    --ticket: calc(548 * var(--p));
    --air: max(25px, 30 * var(--p));
    --rim-wide: calc(18.3 * var(--p));
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    width: 100%;
    height: 100%;
    overflow: hidden;
    container-type: size;
  }

  /* ---------- the two halves ---------- */
  .scene {
    position: absolute;
    z-index: -1;
    inset: 0;
    overflow: hidden;
  }
  .rays.rays {
    --x: 0.5;
    --y: var(--from);
    --z: calc(1.05 * var(--p));
    --spread: calc(1080 * var(--p));
    position: absolute;
    inset: 0;
  }
  /* the dots stay quiet behind the logo */
  .rays.rays::before {
    opacity: 0.6;
  }
  /* the same frame on both sides: a line a little darker than its band */
  .rays.red.red {
    --line: #d43829;
    --rim: url($lib/design/art/desktop/poster-frame-fascist.svg);
  }
  /* The dark quilt of the other pages, very faint, and less light towards the edges */
  .shade {
    position: absolute;
    inset: 0;
    background: radial-gradient(
      ellipse 72% 78% at 50% 42%,
      rgba(8, 6, 4, 0.06) 25%,
      rgba(8, 6, 4, 0.3) 65%,
      rgba(8, 6, 4, 0.68)
    );
  }
  .shade::before {
    content: "";
    position: absolute;
    inset: var(--rim-wide);
    background: url($lib/design/art/desktop/poster-quilt.svg) center top / calc(135 * var(--p))
      calc(135 * var(--p));
    opacity: 0.2;
  }
  .half {
    position: absolute;
    inset: 0;
    clip-path: polygon(
      calc(50% + 100cqh * var(--from) * var(--lean)) 0,
      100% 0,
      100% 100%,
      calc(50% - 100cqh * (1 - var(--from)) * var(--lean)) 100%
    );
  }
  .seam {
    position: absolute;
    left: calc(50% - 6 * var(--p));
    top: calc(100% * var(--from) - 100cqh);
    width: calc(12 * var(--p));
    height: 200cqh;
    transform: rotate(11deg);
    background: radial-gradient(circle, #4a3d22 0.09em, rgba(74, 61, 34, 0) 0.13em) 50% 0/0.5em
        0.5em repeat-y,
      linear-gradient(90deg, #f7ebc8, #ded1a8);
    font-size: calc(13 * var(--p));
    box-shadow: 0 0 calc(12 * var(--p)) rgba(0, 0, 0, 0.55),
      calc(2 * var(--p)) 0 0 var(--paper-edge);
  }

  /* ---------- the teams ---------- */
  .team-side {
    --side: 1;
    --gate: calc(54 * var(--p));
    position: absolute;
    top: 0;
    bottom: var(--bar);
    left: 0;
    width: calc(50% - var(--ticket) / 2 - var(--air));
  }
  .team-side.right {
    --side: -1;
    left: auto;
    right: 0;
  }
  /* A gate around the logo and the ticket. No card touches it */
  .column.column,
  .sword.sword {
    --q: calc(1.5 * var(--p));
    position: absolute;
    top: calc(52 * var(--p));
    bottom: calc(-6 * var(--p));
    right: 0;
    filter: drop-shadow(0 calc(4 * var(--p)) calc(5 * var(--p)) rgba(0, 0, 0, 0.45));
  }
  .sword.sword {
    --q: calc(1.35 * var(--p));
    right: auto;
    left: 0;
  }
  .place {
    --wide: calc(188 * var(--p));
    /* the middle of the room between the frame of the page and the gate */
    --middle: calc(50% + (var(--rim-wide) - var(--gate)) / 2 * var(--side));
    position: absolute;
    left: calc(var(--middle) - var(--wide) / 2 + var(--dx) * var(--p) * var(--side));
    bottom: calc(var(--dy) * var(--p));
    animation: rise 0.7s var(--wait) cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
  }
  .place > .card {
    --w: var(--wide);
    transform: rotate(calc(var(--turn) * var(--side)));
    transition: transform 0.25s;
  }
  /* The two small cards go down like stairs, so that each one shows its whole title */
  .outer {
    --dx: -46;
    --dy: 412;
    --turn: -5deg;
    --wait: 0.12s;
  }
  .inner {
    --dx: 46;
    --dy: 322;
    --turn: 4deg;
    --wait: 0.06s;
  }
  .front {
    --wide: calc(282 * var(--p));
    --dx: 0;
    --dy: -38;
    --turn: -2deg;
    --wait: 0s;
  }
  /* they stay in the shade: the large card leads */
  .place:not(.front) > .card {
    filter: brightness(0.82);
  }
  /* the small print of the small cards, as large as the other texts */
  .place:not(.front) small {
    font-size: calc(9.4 * var(--u));
    letter-spacing: 0.04em;
  }
  @keyframes rise {
    from {
      transform: translateY(calc(260 * var(--p)));
      opacity: 0;
    }
  }
  @media (hover: hover) {
    .place:hover > .card {
      transform: translateY(calc(-10 * var(--p))) rotate(calc(var(--turn) * var(--side) * 0.4));
    }
  }

  /* ---------- the logo and the ticket ---------- */
  main {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 0;
    padding: calc(30 * var(--p)) 0 calc(26 * var(--p));
    pointer-events: none;
  }
  h1 {
    flex: 1 1 0;
    min-height: 0;
    max-height: calc(378 * var(--p));
    /* the picture ends a little lower than its letters: 14px of air or more under them */
    margin-bottom: max(6 * var(--p), 15px - 10 * var(--p));
    line-height: 0;
    /* the letters stand in the middle, not the letters with their shadow */
    transform: translateX(calc(12 * var(--p)));
    filter: drop-shadow(0 calc(8 * var(--p)) calc(10 * var(--p)) rgba(0, 0, 0, 0.4));
  }
  h1 img {
    width: auto;
    max-width: none;
    height: 100%;
  }
  .ticket {
    --k: calc(1.25 * var(--p));
    --wid: calc(24 * var(--k)) calc(24 * var(--k)) calc(32 * var(--k));
    --out: calc(2 * var(--k)) calc(2 * var(--k)) calc(10 * var(--k));
    --d: calc(7 * var(--k));
    --at: calc(19.2 * var(--k));
    --mid: calc(32 * var(--k));
    flex: none;
    width: var(--ticket);
    padding: calc(24 * var(--p)) calc(34 * var(--p)) calc(35 * var(--p));
    pointer-events: auto;
  }
  label {
    display: block;
    margin: 0 calc(4 * var(--p)) calc(7 * var(--p));
    font-size: calc(19 * var(--p));
    line-height: 1.25;
  }
  .ticket :global(.field) {
    height: calc(66 * var(--p));
  }
  .ticket :global(.field input) {
    padding: calc(2 * var(--p)) calc(22 * var(--p)) 0;
    font-size: calc(35 * var(--p));
  }
  .ticket :global(.field > button) {
    width: calc(44 * var(--p));
    height: calc(44 * var(--p));
  }
  .ticket :global(.field > .btn) {
    width: calc(48 * var(--p));
    height: calc(48 * var(--p));
  }
  .dots {
    margin: calc(20 * var(--p)) calc(2 * var(--p));
  }
  /* why the nickname couldn't be saved takes the place of the dotted line: nothing moves */
  .ticket.failed .dots {
    visibility: hidden;
  }
  .ticket :global(.error) {
    position: absolute;
    margin: calc(8 * var(--p)) calc(4 * var(--p)) 0;
    font-size: calc(18 * var(--p));
  }
  .play {
    display: grid;
    grid-template-columns: 1.72fr 1fr;
    gap: calc(14 * var(--p));
  }
  .play > .btn {
    --k: calc(1.1 * var(--p));
    --wid: calc(24 * var(--k)) calc(24 * var(--k)) calc(32 * var(--k));
    --out: calc(2 * var(--k)) calc(2 * var(--k)) calc(10 * var(--k));
    --d: calc(6 * var(--k));
    --mid: calc(20 * var(--k));
    min-height: calc(82 * var(--p));
    padding: 0 calc(12 * var(--p));
    font-size: calc(36 * var(--p));
    white-space: nowrap;
  }
  .play > .dark {
    font-size: calc(30 * var(--p));
  }

  .play .lines::before,
  .play .lines::after {
    max-width: calc(45 * var(--p));
    height: calc(10.4 * var(--p));
    mask-size: calc(45 * var(--p)) calc(10.4 * var(--p));
  }

  /* ---------- the menu ---------- */
  .bar {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: calc(8 * var(--p));
    height: var(--bar);
    padding: calc(16 * var(--p)) calc(30 * var(--p)) 0;
    box-shadow: 0 calc(-8 * var(--p)) calc(16 * var(--p)) rgba(0, 0, 0, 0.45);
  }
  .entry {
    display: flex;
    align-items: center;
    gap: calc(9 * var(--p));
    height: calc(44 * var(--p));
    padding: 0 calc(15 * var(--p));
    border-radius: calc(4 * var(--p));
    color: var(--text);
    font-size: max(14px, 18 * var(--p));
    white-space: nowrap;
    transition: color 0.15s, background 0.15s;
  }
  .entry :global(.i) {
    --is: calc(23 * var(--p)) !important;
    color: var(--amber);
  }
  @media (hover: hover) {
    .entry:hover:enabled {
      background: #161715;
      color: var(--amber);
    }
  }
  .entry:focus-visible {
    outline: calc(3 * var(--p)) solid var(--focus);
  }
  .entry:disabled {
    opacity: 0.7;
  }
  /* the switch of the kit, in the size of the window */
  .bar .entry > .toggle.toggle {
    width: calc(58 * var(--p));
    height: calc(30 * var(--p));
    margin-left: calc(2 * var(--p));
  }
  .bar .entry > .toggle.toggle::after {
    left: calc(5 * var(--p));
    top: calc(5 * var(--p));
    width: calc(24 * var(--p));
    height: calc(20 * var(--p));
  }
  .bar .entry[aria-checked="true"] > .toggle.toggle::after {
    transform: translateX(calc(24 * var(--p)));
  }
  /* the whole menu fits in the smallest windows */
  @media (max-width: 1000px) {
    .bar {
      gap: 0;
      padding-inline: 0;
    }
    .entry {
      padding: 0 calc(10 * var(--p));
    }
  }
  .mode {
    min-width: 9.1em;
    text-align: left;
  }

  .tip {
    position: absolute;
    right: calc(40 * var(--p));
    top: calc(40 * var(--p));
    display: flex;
    align-items: center;
    padding-left: calc(16 * var(--p));
    border-radius: 4px;
    background: var(--dark);
    box-shadow: inset 0 0 0 1.5px #ddcfa5, 0 3px 0 var(--edge), 0 7px 9px rgba(0, 0, 0, 0.6);
    font-size: max(13px, 16 * var(--p));
  }
  .tip > button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    color: var(--amber);
  }

  @media (prefers-reduced-motion: reduce) {
    .place {
      animation: none;
    }
    .place > .card,
    .entry {
      transition: none;
    }
    .place:hover > .card {
      transform: rotate(calc(var(--turn) * var(--side)));
    }
  }
</style>
