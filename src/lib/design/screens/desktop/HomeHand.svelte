<script lang="ts">
  /** The home page on a computer: the logo and what to do on the left, a hand of cards on the right. */
  import "$lib/design/new_look.css"
  import "$lib/design/desktop.css"
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import lizard from "$lib/design/art/desktop/hand-fascist-lizard.webp"
  import hitler from "$lib/design/art/desktop/hand-hitler.webp"
  import grandmother from "$lib/design/art/desktop/hand-liberal-5.webp"
  import lady from "$lib/design/art/desktop/hand-liberal-6.webp"
  import logo from "$lib/design/art/logo.svg"
  import Icon from "$lib/design/Icon.svelte"
  import TextField from "$lib/design/TextField.svelte"
  import { canInstall, currentDevice, needsInstallHint } from "$lib/install"
  import { isInstallHintDismissed, rememberInstallHintDismissed } from "$lib/local_session"
  import { cleanNickname } from "$lib/nickname"

  type MenuChoice = "history" | "rules" | "about" | "install" | "account" | "signOut"

  interface HandCard {
    /** No picture: the party membership card, drawn by the css. */
    readonly picture?: string
    readonly role?: "Liberal" | "Fascist" | "Hitler"
    /** Degrees from the middle of the hand. */
    readonly angle: number
    /** The card in front has the highest. */
    readonly layer: number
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

  /** From the left. The two reptiles look outwards: the card in front doesn't hide their faces. */
  const HAND: readonly HandCard[] = [
    { angle: -21.5, layer: 1 },
    { picture: hitler, role: "Hitler", angle: -9, layer: 2 },
    { picture: lady, role: "Liberal", angle: 4, layer: 4 },
    { picture: lizard, role: "Fascist", angle: 19, layer: 3 },
    { picture: grandmother, role: "Liberal", angle: 33, layer: 2 },
  ]

  const isInstallable: boolean = canInstall()
  let isTipVisible: boolean = needsInstallHint(currentDevice(), isInstallHintDismissed())

  // The switch turns at once, before the server knows
  let isStreamerShown: boolean
  $: if (!isSavingStreamer) isStreamerShown = isStreamer

  function hideTip() {
    isTipVisible = false
    rememberInstallHintDismissed()
  }
</script>

<div class="new-look desktop">
  <div class="home">
    <div aria-hidden="true" class="hand">
      {#each HAND as { picture, role, angle, layer }}
        <div class="held" class:front={layer === 4} style="--angle: {angle}deg; z-index: {layer}">
          {#if picture === undefined}
            <div class="card member-liberal" />
          {:else}
            <div class="card" class:fascist-role={role === "Fascist"}>
              <img alt="" src={picture} />
              <small>Your secret role</small>
              <b>{role}</b>
            </div>
          {/if}
        </div>
      {/each}
    </div>

    <main>
      <h1><img alt="Secret Hitler" height="308" src={logo} width="438" /></h1>
      <div class="panel play">
        <div class="nickname">
          <label for="nickname">Your nickname</label>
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
        <button class="btn big" on:click={() => dispatch("create")} type="button">
          <span class="lines e">Create game</span>
        </button>
        <button class="btn dark big" on:click={() => dispatch("join")} type="button">
          <span class="e">Join game</span>
        </button>
      </div>
    </main>

    <nav aria-label="Menu" class="ts">
      <button on:click={() => dispatch("choose", "history")} type="button">Game history</button>
      <button
        aria-checked={isStreamerShown}
        class="streamer"
        disabled={isSavingStreamer}
        on:click={() => {
          if (isSavingStreamer) return
          isStreamerShown = !isStreamerShown
          dispatch("toggleStreamer")
        }}
        role="switch"
        type="button"
      >
        <span>Streamer mode: <span class="state">{isStreamerShown ? "on" : "off"}</span></span>
        <span class="toggle" />
      </button>
      <button on:click={() => dispatch("choose", "rules")} type="button">How to play</button>
      <button on:click={() => dispatch("choose", "about")} type="button">About</button>
      {#if isInstallable}
        <button on:click={() => dispatch("choose", "install")} type="button">Install app</button>
      {/if}
      <button on:click={() => dispatch("choose", "account")} type="button">My account</button>
      <button on:click={() => dispatch("choose", "signOut")} type="button">Sign out</button>
    </nav>

    {#if isTipVisible}
      <div class="tip">
        <span>Tap Share, then “Add to Home Screen”, to play it like an app.</span>
        <button aria-label="Hide this tip" on:click={hideTip} type="button">
          <Icon name="close" size={18} />
        </button>
      </div>
    {/if}
  </div>
</div>

<style>
  .new-look {
    width: 100%;
    height: 100%;
    background: var(--page);
  }
  /* --side is the margin of the page: on a very wide screen the poster stays in the middle. --more and
     --wide are the height and the width that a window of another shape has left. */
  .home {
    --more: max(0px, 100vh - 800 * var(--u));
    --wide: clamp(0px, 100vw - 1440 * var(--u), 220 * var(--u));
    --side: max(72 * var(--u), 50% - 760 * var(--u));
    position: relative;
    isolation: isolate;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: radial-gradient(
        ellipse calc(470 * var(--u)) calc(330 * var(--u)) at calc(var(--side) + 330 * var(--u))
          calc(290 * var(--u)),
        rgba(255, 214, 160, 0.3),
        rgba(255, 214, 160, 0)
      ),
      radial-gradient(
        circle calc(800 * var(--u)) at calc(100% - 420 * var(--u)) 34%,
        rgba(255, 206, 140, 0.55),
        rgba(255, 206, 140, 0.2) 48%,
        rgba(255, 206, 140, 0)
      ),
      var(--page) url(../../art/frames/quilt.svg) center top / calc(135 * var(--u))
        calc(135 * var(--u));
  }

  /* ---------- the menu ---------- */
  nav {
    position: absolute;
    z-index: 3;
    right: var(--side);
    top: calc(22 * var(--u));
    display: flex;
    align-items: center;
    gap: calc(36 * var(--u));
    font-size: max(13px, 17 * var(--u));
    line-height: 1.2;
    white-space: nowrap;
  }
  nav button {
    position: relative;
    display: flex;
    align-items: center;
    gap: calc(10 * var(--u));
    min-height: calc(40 * var(--u));
    border-radius: 2px;
    cursor: pointer;
    transition: color 0.15s;
  }
  /* the dotted line of the windows, under the entry the mouse is on */
  nav button::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: calc(3 * var(--u));
    height: 2px;
    background: radial-gradient(circle, var(--amber) 0.8px, rgba(240, 207, 134, 0) 1.15px) 0 0/3.75px
      2px repeat-x;
    opacity: 0;
    transition: opacity 0.15s;
  }
  /* the diamond of the large buttons, between two entries */
  nav button + button::before {
    content: "";
    position: absolute;
    left: calc(-21 * var(--u));
    width: calc(6 * var(--u));
    height: calc(6 * var(--u));
    background: var(--sand);
    opacity: 0.7;
    transform: rotate(45deg) skew(-8deg, -8deg);
  }
  nav button:hover {
    color: var(--amber);
  }
  nav button:hover::after {
    opacity: 1;
  }
  nav button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: calc(3 * var(--u));
  }
  nav button:disabled {
    opacity: 0.6;
    pointer-events: none;
  }
  /* so that the line doesn't move when it turns */
  .state {
    display: inline-block;
    min-width: 1.5em;
    text-align: left;
  }
  .streamer .toggle {
    width: calc(46 * var(--u));
    height: calc(24 * var(--u));
  }
  .streamer .toggle::before {
    inset: calc(2 * var(--u));
    border-width: calc(2 * var(--u));
  }
  .streamer .toggle::after {
    left: calc(4 * var(--u));
    top: calc(4 * var(--u));
    width: calc(18 * var(--u));
    height: calc(16 * var(--u));
    border-width: calc(2 * var(--u));
  }
  .streamer[aria-checked="true"] .toggle::after {
    transform: translateX(calc(20 * var(--u)));
  }

  /* ---------- the left half ---------- */
  main {
    position: absolute;
    z-index: 2;
    left: var(--side);
    top: calc(76 * var(--u) + 0.35 * var(--more));
    bottom: calc(50 * var(--u) + 0.2 * var(--more));
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    width: calc(580 * var(--u));
  }
  /* the shade under the letters is empty on the right: the block may go over it, for an error */
  h1 {
    flex: none;
    margin-bottom: calc(-36 * var(--u));
    line-height: 0;
  }
  h1 img {
    width: calc(590 * var(--u));
    max-width: none;
    margin-left: calc(-8 * var(--u));
    height: auto;
  }
  .play {
    flex: none;
    --d: calc(8 * var(--u));
    --at: calc(21 * var(--u));
    --mid: calc(35 * var(--u));
    --wid: calc(26 * var(--u)) calc(26 * var(--u)) calc(35 * var(--u));
    --out: calc(2 * var(--u)) calc(2 * var(--u)) calc(11 * var(--u));
    display: grid;
    grid-template-columns: 1.68fr 1fr;
    gap: calc(24 * var(--u)) calc(18 * var(--u));
    padding: calc(26 * var(--u)) calc(32 * var(--u)) calc(34 * var(--u));
  }
  .nickname {
    grid-column: 1 / -1;
  }
  label {
    display: block;
    margin: 0 calc(2 * var(--u)) calc(6 * var(--u));
    font-size: calc(18 * var(--u));
    line-height: calc(24 * var(--u));
  }
  .play :global(.field) {
    height: calc(64 * var(--u));
  }
  .play :global(.field input) {
    padding: calc(2 * var(--u)) calc(22 * var(--u)) 0;
    font-size: calc(34 * var(--u));
  }
  .play :global(.field > .stamp),
  .play :global(.field > .btn) {
    width: calc(44 * var(--u));
    height: calc(44 * var(--u));
  }
  .play :global(.field .i) {
    width: calc(22 * var(--u));
    height: calc(22 * var(--u));
  }
  .play :global(.error) {
    font-size: calc(17 * var(--u));
  }
  .play .btn.big {
    --d: calc(7 * var(--u));
    --at: calc(9 * var(--u));
    --mid: calc(23 * var(--u));
    --wid: calc(27 * var(--u)) calc(27 * var(--u)) calc(36 * var(--u));
    --out: calc(2 * var(--u)) calc(2 * var(--u)) calc(11 * var(--u));
    min-height: calc(82 * var(--u));
    padding: calc(8 * var(--u)) calc(16 * var(--u));
    font-size: calc(37 * var(--u));
    white-space: nowrap;
  }
  .btn.big .lines {
    gap: calc(9 * var(--u));
    margin: 0;
  }
  .btn.big .lines::before,
  .btn.big .lines::after {
    max-width: calc(45 * var(--u));
    height: calc(10.4 * var(--u));
    mask-size: calc(45 * var(--u)) calc(10.4 * var(--u));
  }
  .play .btn.dark.big {
    --at: calc(19 * var(--u));
    font-size: calc(32 * var(--u));
  }

  /* ---------- the hand ---------- */
  /* Every card turns around the same point, under the window */
  .hand {
    --card: calc(440 * var(--u) + 0.1 * var(--more));
    position: absolute;
    z-index: 1;
    right: calc(max(0px, 50% - 830 * var(--u)) + 92 * var(--u) + 0.5 * var(--wide));
    top: calc(192 * var(--u) + 0.75 * var(--more));
    width: var(--card);
  }
  .held {
    position: absolute;
    inset: 0 0 auto;
    transform: rotate(var(--angle));
    transform-origin: 50% 156%;
    animation: open 0.7s cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
  }
  @keyframes open {
    from {
      transform: rotate(4deg);
    }
  }
  .held .card {
    --w: var(--card);
    --t: 4;
    --shade: 0.4;
    --glow: calc(-8 * var(--u)) 0 calc(24 * var(--u)) rgba(0, 0, 0, 0.6);
    transition: transform 0.25s;
  }
  /* the cards behind get less light */
  .held:not(.front) .card:not(.member-liberal)::before {
    content: "";
    position: absolute;
    z-index: 1;
    inset: 0;
    border-radius: inherit;
    background: rgba(46, 24, 0, 0.17);
  }
  .held.front .card {
    --shade: 0.16;
  }
  .held:hover .card {
    transform: translateY(-3%);
  }

  /* ---------- the tip of an iPad ---------- */
  .tip {
    position: absolute;
    z-index: 3;
    left: var(--side);
    top: calc(16 * var(--u));
    width: calc(380 * var(--u));
    display: flex;
    align-items: center;
    padding-left: 12px;
    border-radius: 4px;
    background: var(--dark);
    box-shadow: inset 0 0 0 1.5px #ddcfa5, 0 3px 0 var(--edge), 0 7px 9px rgba(0, 0, 0, 0.6);
    font-size: max(13px, 15 * var(--u));
    line-height: 1.25;
  }
  .tip > span {
    flex: 1;
  }
  .tip > button {
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    color: var(--amber);
  }

  @media (prefers-reduced-motion: reduce) {
    .held {
      animation: none;
    }
    .held .card,
    nav button,
    nav button::after {
      transition: none;
    }
    .held:hover .card {
      transform: none;
    }
  }
</style>
