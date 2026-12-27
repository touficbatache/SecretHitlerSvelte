<script lang="ts">
  /**
   * The home page, laid out for phones. A computer gets desktop/HomeTable.svelte. What the buttons do
   * is in components/HomePage.svelte, for both looks.
   */
  import "$lib/design/new_look.css"
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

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
  import TextField from "$lib/design/TextField.svelte"
  import { currentDevice, isInstallable, needsInstallHint } from "$lib/install"
  import { cleanNickname } from "$lib/nickname"

  export let isSignedIn: boolean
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
    choose: HomeChoice
  }> = createEventDispatcher<{
    save: null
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
      bind:name
      {isSavingName}
      {isSavingStreamer}
      {isSignedIn}
      {isStreamer}
      {nameError}
      on:choose
      on:create
      on:join
      on:save
      on:toggleStreamer
      {savedName}
    />
  {/await}
{:else}
  <div class="new-look home">
    {#if $isInstallable || hasInstallSteps}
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
      <div class="menu">
        <HomeMenu
          bind:isStreamer={isStreamerShown}
          {isSavingStreamer}
          {isSignedIn}
          on:choose={choose}
          on:toggleStreamer
        />
      </div>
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
      {#if isSignedIn}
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
      {:else}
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
  h1 {
    position: absolute;
    z-index: 2;
    left: 0;
    right: 0;
    top: 76px;
    line-height: 0;
    text-align: center;
  }
  h1 img {
    display: inline-block;
    width: 244px;
    height: auto;
    margin-left: 16px;
  }
  /* Drawn for a width of 390 px, then --k times that size. --more: what is left on each side */
  .banners {
    --k: 1;
    --more: max(0px, 50cqw / var(--k) - 195px);
    position: absolute;
    z-index: 1;
    left: 50%;
    bottom: 0;
    width: 390px;
    height: 340px;
    margin-left: -195px;
    transform: scale(var(--k));
    transform-origin: 50% 100%;
  }
  /* not "display: none", or the pictures would only start to load once they are shown */
  .waiting {
    opacity: 0;
  }
  .waiting > :global(*) {
    animation: none;
  }
  /* on short screens, both get smaller: the buttons have to stay on the screen */
  @container (max-height: 420px) {
    h1 {
      top: 34px;
    }
    h1 img {
      width: 196px;
    }
    .banners {
      --k: 0.7;
      bottom: -6px;
    }
  }
  @container (max-height: 330px) {
    h1 {
      top: 20px;
    }
    h1 img {
      width: 150px;
    }
    .banners {
      --k: 0.55;
    }
  }
  @container (max-height: 255px) {
    h1 {
      top: 14px;
    }
    h1 img {
      width: 120px;
    }
    .banners {
      --k: 0.42;
    }
  }
  @container (max-height: 190px) {
    h1 {
      top: 10px;
    }
    h1 img {
      width: 100px;
    }
    .banners {
      --k: 0.32;
    }
  }
  /* a tablet held upright */
  @container (min-width: 600px) and (min-height: 600px) {
    h1 {
      top: 9cqh;
    }
    h1 img {
      width: 340px;
    }
    .banners {
      --k: 1.5;
    }
  }

  /* ---------- nickname and buttons ---------- */
  .play {
    position: relative;
    z-index: 1;
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 13px;
    padding: 32px max(20px, 50% - 216px) calc(24px + env(safe-area-inset-bottom));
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
  label {
    display: block;
    margin: 0 2px 6px;
    font-size: 18px;
    line-height: 1.25;
  }
  .nickname :global(.field) {
    height: 58px;
  }
  .nickname :global(.field input) {
    padding: 2px 18px 0;
    font-size: 29px;
  }
  .pitch {
    margin: 0 2px 2px;
    font-size: 21px;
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
    min-height: 72px;
    font-size: 34px;
  }

  .lines::before,
  .lines::after {
    max-width: 58px;
    height: 13.4px;
    mask-size: 58px 13.4px;
  }

  @media (max-height: 600px) {
    .play {
      gap: 11px;
      padding-top: 27px;
      padding-bottom: calc(17px + env(safe-area-inset-bottom));
    }
    .nickname :global(.field) {
      height: 52px;
    }
    .pitch {
      font-size: 18px;
    }
    .pitch > span {
      margin-top: 2px;
      font-size: 16px;
    }
    .play > .big {
      min-height: 60px;
      font-size: 30px;
    }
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

  /* ---------- install app and menu ---------- */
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
  /* on short screens, beside the logo, there is only room for its icon */
  @media (max-height: 740px) {
    .home > .install {
      width: 48px;
      padding: 0;
    }
    .install > span {
      display: none;
    }
  }
  /* on the narrowest phones, the logo makes room for both buttons */
  @media (max-width: 359px) and (max-height: 740px) {
    .install ~ .stage > h1 {
      right: 106px;
    }
  }
  .menu {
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
  }
</style>
