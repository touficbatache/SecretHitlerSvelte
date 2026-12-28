<script lang="ts">
  /**
   * The home page, laid out for phones. A computer gets desktop/HomeTable.svelte. What the buttons do
   * is in components/HomePage.svelte, for both looks.
   */
  import "$lib/design/new_look.css"
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import Overlay from "$lib/components/Overlay.svelte"
  import logo from "$lib/design/art/logo.svg"
  import frog from "$lib/design/art/portrait-fascist-frog.webp"
  import snake from "$lib/design/art/portrait-fascist-snake.webp"
  import hitler from "$lib/design/art/portrait-hitler.webp"
  import liberal1 from "$lib/design/art/portrait-liberal-1.webp"
  import liberal5 from "$lib/design/art/portrait-liberal-5.webp"
  import liberal6 from "$lib/design/art/portrait-liberal-6.webp"
  import { isDesktop } from "$lib/design/desktop"
  import type { HomeChoice } from "$lib/design/home_menu"
  import HomeBanner from "$lib/design/HomeBanner.svelte"
  import HomeMenu from "$lib/design/HomeMenu.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import { picturesLoaded } from "$lib/design/pictures"
  import WinsBox from "$lib/design/WinsBox.svelte"
  import { currentDevice, isInstallable, needsInstallHint } from "$lib/install"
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

  let menuButton: HTMLButtonElement
  let isMenuOpen: boolean = false
  // The layout for computers has no such menu: it mustn't be open when this one comes back
  $: if ($isDesktop) isMenuOpen = false
  // On an iPhone, the button opens the steps
  const hasInstallSteps: boolean = needsInstallHint(currentDevice(), false)
  $: canInstall = $isInstallable || hasInstallSteps

  // The row of the menu turns at once, before the server knows, and back if it couldn't be saved
  let isStreamerShown: boolean
  $: if (!isSavingStreamer) isStreamerShown = isStreamer

  // The banners only slide in once their pictures are there
  let banners: HTMLElement | undefined
  let isReady: boolean = false

  onMount(async () => {
    if (banners !== undefined) await picturesLoaded(banners)
    isReady = true
  })

  function closeMenu() {
    isMenuOpen = false
    menuButton.focus()
  }

  function install() {
    isMenuOpen = false
    dispatch("choose", "install")
  }

  function choose({ detail }: CustomEvent<HomeChoice>) {
    isMenuOpen = false
    dispatch("choose", detail)
  }
</script>

<svelte:window on:keydown={({ key }) => key === "Escape" && isMenuOpen && closeMenu()} />

{#if $isDesktop}
  <!-- Loaded only here, so that phones don't download its pictures -->
  {#await import("$lib/design/screens/desktop/HomeTable.svelte") then { default: HomeTable }}
    <HomeTable
      {areWinsLoading}
      {isSavingStreamer}
      {isSignedIn}
      {isStreamer}
      {name}
      on:choose
      on:create
      on:join
      on:toggleStreamer
      {wins}
    />
  {/await}
{:else}
  <div class="new-look home" class:signed-in={isSignedIn}>
    {#if isSignedIn}
      <div class="wins-place" class:beside-install={canInstall}>
        <WinsBox
          falls
          isLoading={areWinsLoading}
          {name}
          on:click={() => dispatch("choose", "account")}
          {wins}
        />
      </div>
    {/if}
    {#if canInstall}
      <button aria-label="Install app" class="stamp install" on:click={install} type="button">
        <Icon name="install" size={21} />
        <span>Install app</span>
      </button>
    {/if}
    <button
      bind:this={menuButton}
      aria-expanded={isMenuOpen}
      aria-label="Menu"
      class="stamp open-menu"
      on:click={() => (isMenuOpen = !isMenuOpen)}
      type="button"
    >
      <Icon name={isMenuOpen ? "close" : "menu"} size={isMenuOpen ? 22 : 24} />
    </button>
    {#if isMenuOpen}
      <div class="behind" on:click={closeMenu} role="presentation" />
      <Overlay classes="contents" windowClasses="menu">
        <HomeMenu
          bind:isStreamer={isStreamerShown}
          {isSavingStreamer}
          {isSignedIn}
          on:choose={choose}
          on:toggleStreamer
        />
      </Overlay>
    {/if}

    <div class="stage">
      <div class="light" />
      <div bind:this={banners} aria-hidden="true" class="banners" class:waiting={!isReady}>
        <HomeBanner portraits={[liberal1, liberal6, liberal5]} side="blue" />
        <HomeBanner portraits={[snake, hitler, frog]} side="red" />
      </div>
      <h1><img alt="Secret Hitler" height="308" src={logo} width="438" /></h1>
    </div>

    <div class="play">
      <div class="bed"><div class="strip" /></div>
      {#if !isSignedIn}
        <p class="pitch ts">
          The social deduction board game, online with your friends!
          <span>From 5 to 10 players</span>
        </p>
      {/if}
      <button class="btn big" on:click={() => dispatch("create")} type="button">
        <span class="lines e">Create game</span>
      </button>
      <button class="btn dark big" on:click={() => dispatch("join")} type="button">
        <span class="lines e">Join game</span>
      </button>
    </div>
  </div>
{/if}

<style>
  .home {
    position: relative;
    isolation: isolate;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--page) url($lib/design/art/frames/quilt.svg) center top/135px 135px;
    /* a layer of its own: Safari doesn't draw it all again when a window opens or closes over it */
    will-change: opacity;
  }

  /* ---------- logo and banners ---------- */
  .stage {
    position: relative;
    z-index: 0;
    flex: 1 1 0;
    min-height: 0;
    container-type: size;
  }
  .light {
    position: absolute;
    inset: 0;
    background: radial-gradient(
      75% 48% at 50% 60%,
      rgba(255, 214, 150, 0.2),
      rgba(255, 214, 150, 0)
    );
  }
  /* --logo: a unit of the logo, drawn 244 wide and 172 high. --k: a unit of the banners, drawn 390 wide
     and 294 high, always 30% smaller. Both are as large as the stage allows. --free: the height that
     is left. */
  .stage > * {
    --logo: min(100cqw / 390, 100cqh / 474, 1.7px);
    --k: calc(0.7 * var(--logo));
    --free: calc(100cqh - 172 * var(--logo) - 294 * var(--k));
  }
  h1 {
    position: absolute;
    z-index: 2;
    left: 0;
    right: 0;
    /* below the buttons at the top */
    top: max(74px, 0.8 * var(--free));
    line-height: 0;
    text-align: center;
  }
  h1 img {
    display: inline-block;
    width: calc(244 * var(--logo));
    height: auto;
    margin-left: calc(16 * var(--logo));
  }
  /* no room below the buttons: beside them, and away from them */
  @container (max-height: 470px) {
    h1 {
      right: 44px;
      top: calc(0.7 * var(--free));
    }
  }
  /* signed in: below the medal of the wins, which ends 126px from the top */
  .signed-in > .stage > * {
    --logo: min(100cqw / 390, (100cqh - 112px) / 378, 1.7px);
  }
  .signed-in h1 {
    right: 0;
    top: max(130px, 0.8 * var(--free));
  }
  /* --more: what the screen has beyond the drawing, on each side */
  .banners {
    --more: max(0px, 50cqw - 195 * var(--k));
    position: absolute;
    z-index: 1;
    left: 50%;
    bottom: 0;
    width: calc(390 * var(--k));
    height: calc(340 * var(--k));
    margin-left: calc(-195 * var(--k));
  }
  /* not "display: none", or the pictures would only start to load once they are shown */
  .waiting {
    opacity: 0;
  }
  .waiting > :global(*) {
    animation: none;
  }

  /* ---------- buttons ---------- */
  /* --g: from 0 on a page 600px high (a small phone in Safari) to 1px at 797px (an iPhone, full screen) */
  .play {
    --g: clamp(0px, (100dvh - 600px) / 197, 1px);
    position: relative;
    z-index: 1;
    flex: none;
    display: flex;
    flex-direction: column;
    gap: calc(10px + 3 * var(--g));
    padding: calc(26px + 6 * var(--g)) max(20px, 50% - 216px)
      calc(16px + 8 * var(--g) + env(safe-area-inset-bottom));
  }
  .bed {
    position: absolute;
    z-index: -1;
    inset: 0;
    filter: drop-shadow(0 -6px 10px rgba(0, 0, 0, 0.65));
  }
  .bed > .strip {
    height: 100%;
    padding: 0;
  }
  .pitch {
    margin: 0 2px 2px;
    font-size: calc(19px + 2 * var(--g));
    line-height: 1.32;
    text-wrap: balance;
  }
  .pitch > span {
    display: block;
    margin-top: 5px;
    color: var(--amber);
    font-size: 18px;
  }
  .play > .big {
    min-height: calc(60px + 12 * var(--g));
    font-size: calc(30px + 4 * var(--g));
  }

  .lines::before,
  .lines::after {
    max-width: 58px;
    height: 13.4px;
    mask-size: 58px 13.4px;
  }

  /* a phone held sideways: the buttons go beside the logo */
  @media (orientation: landscape) and (max-height: 600px) {
    .home {
      flex-direction: row;
    }
    .play {
      box-sizing: border-box;
      justify-content: center;
      width: 46%;
      padding-right: max(20px, env(safe-area-inset-right));
      padding-left: 20px;
    }
  }

  /* ---------- wins, install app and menu ---------- */
  /* The wins take the room that the buttons leave. The medal goes 10px past them. */
  .wins-place {
    --edges: calc(
      max(18px, env(safe-area-inset-left)) - 18px + max(16px, env(safe-area-inset-right)) - 16px
    );
    position: absolute;
    /* over the banners, and under the menu */
    z-index: 3;
    left: max(18px, env(safe-area-inset-left));
    top: env(safe-area-inset-top);
    width: min(233px, 100% - 106px - var(--edges));
  }
  .wins-place.beside-install {
    width: min(233px, 100% - 245px - var(--edges));
  }
  .install,
  .open-menu {
    position: absolute;
    z-index: 6;
    right: max(16px, env(safe-area-inset-right));
    top: calc(16px + env(safe-area-inset-top));
  }
  .home > .install {
    right: calc(58px + max(16px, env(safe-area-inset-right)));
    width: auto;
    gap: 8px;
    padding: 0 17px 1px 14px;
    color: var(--cream);
    font-size: 16.5px;
    white-space: nowrap;
  }
  /* on short and on narrow screens, there is only room for its icon */
  @media (max-height: 779px), (max-width: 374px) {
    .wins-place.beside-install {
      width: min(233px, 100% - 164px - var(--edges));
    }
    .home > .install {
      width: 48px;
      padding: 0;
    }
    .install > span {
      display: none;
    }
  }
  .home > :global(* > .menu) {
    position: absolute;
    z-index: 5;
    right: max(10px, env(safe-area-inset-right));
    top: calc(74px + env(safe-area-inset-top));
    width: min(340px, 100% - 20px);
    max-height: calc(100% - 84px - env(safe-area-inset-top));
    /* the frame of the menu and its shadow go past it */
    margin: 0 -10px;
    padding: 0 10px 10px;
    box-sizing: content-box;
    overflow: hidden auto;
    overscroll-behavior: contain;
    /* it grows out of its button */
    transform-origin: top right;
  }
</style>
