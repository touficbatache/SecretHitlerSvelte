<script lang="ts">
  /**
   * The home page, laid out for phones. A computer gets desktop/HomeTable.svelte. What the buttons do
   * is in routes/+page.svelte, for both looks.
   */
  import "$lib/design/new_look.css"
  import { createEventDispatcher, type EventDispatcher } from "svelte"
  import { fade } from "svelte/transition"

  import { clickOutside } from "$lib/click_outside"
  import logo from "$lib/design/art/logo.svg"
  import frog from "$lib/design/art/portrait-fascist-frog.webp"
  import fascist from "$lib/design/art/portrait-fascist-lizard.webp"
  import snake from "$lib/design/art/portrait-fascist-snake.webp"
  import hitler from "$lib/design/art/portrait-hitler.webp"
  import liberal1 from "$lib/design/art/portrait-liberal-1.webp"
  import liberal3 from "$lib/design/art/portrait-liberal-3.webp"
  import liberal4 from "$lib/design/art/portrait-liberal-4.webp"
  import liberal5 from "$lib/design/art/portrait-liberal-5.webp"
  import liberal6 from "$lib/design/art/portrait-liberal-6.webp"
  import { isDesktop } from "$lib/design/desktop"
  import HomeMenu from "$lib/design/HomeMenu.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import TextField from "$lib/design/TextField.svelte"
  import { canInstall, currentDevice, needsInstallHint } from "$lib/install"
  import { isInstallHintDismissed, rememberInstallHintDismissed } from "$lib/local_session"
  import { cleanNickname } from "$lib/nickname"

  type MenuChoice = "history" | "oldLook" | "rules" | "about" | "install" | "account" | "signOut"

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

  /** From the left. On a phone, only those in the middle. */
  const FACES: { portrait: string; size: number }[] = [
    { portrait: snake, size: 58 },
    { portrait: liberal1, size: 68 },
    { portrait: liberal5, size: 82 },
    { portrait: fascist, size: 100 },
    { portrait: liberal6, size: 126 },
    { portrait: hitler, size: 100 },
    { portrait: liberal3, size: 82 },
    { portrait: frog, size: 68 },
    { portrait: liberal4, size: 58 },
  ]

  let menuButton: HTMLButtonElement
  let isMenuOpen: boolean = false
  // The layout for computers has no such window: it mustn't be open when this one comes back
  $: if ($isDesktop) isMenuOpen = false
  let isTipVisible: boolean = needsInstallHint(currentDevice(), isInstallHintDismissed())

  // The row of the menu turns at once, before the server knows, and back if it couldn't be saved
  let isStreamerShown: boolean
  $: if (!isSavingStreamer) isStreamerShown = isStreamer

  function hideTip() {
    isTipVisible = false
    rememberInstallHintDismissed()
  }

  function closeMenu() {
    isMenuOpen = false
    menuButton.focus()
  }

  function choose({ detail }: CustomEvent<MenuChoice>) {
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
  <div class="new-look">
    <div class="home quilt" class:tipped={isTipVisible}>
      <header>
        <h1><img alt="Secret Hitler" height="308" src={logo} width="438" /></h1>
        <div aria-hidden="true" class="faces">
          {#each FACES as { portrait, size }, index}
            <span class="coin" style="--f: {size}; z-index: {5 - Math.abs(4 - index)}">
              <img alt="" src={portrait} />
            </span>
          {/each}
        </div>
      </header>

      {#if isTipVisible}
        <div class="tip">
          <span>Tap Share, then “Add to Home Screen”, to play it like an app.</span>
          <button aria-label="Hide this tip" on:click={hideTip} type="button">
            <Icon name="close" size={18} />
          </button>
        </div>
      {/if}
      <button
        bind:this={menuButton}
        aria-expanded={isMenuOpen}
        aria-label="Menu"
        class="stamp open-menu"
        on:click={() => (isMenuOpen = !isMenuOpen)}
        type="button"
      >
        <Icon name="menu" size={24} />
      </button>

      <div class="strip dotted foot">
        <div>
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
        <button class="btn big" on:click={() => dispatch("create")} type="button">
          <span class="lines e">Create game</span>
        </button>
        <button class="btn dark big" on:click={() => dispatch("join")} type="button">
          <span class="lines e">Join game</span>
        </button>
      </div>

      {#if isMenuOpen}
        <div class="over" transition:fade={{ duration: 150 }}>
          <div class="veil" />
          <div
            class="menu-window"
            use:clickOutside={{ callback: () => (isMenuOpen = false), excluded: [menuButton] }}
          >
            <HomeMenu
              bind:isStreamer={isStreamerShown}
              canInstall={canInstall()}
              {isSavingStreamer}
              on:choose={choose}
              on:close={closeMenu}
              on:toggleStreamer
            />
          </div>
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .new-look {
    width: 100%;
    height: 100%;
    background: var(--page);
  }
  /* --g goes from 0 on the smallest phones (568px high) to 1px (780px or more) */
  .home {
    --g: clamp(0px, (100dvh - 568px) * 0.0047, 1px);
    position: relative;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    width: 100%;
    height: 100%;
    min-height: 480px;
    overflow: hidden;
  }

  header {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    min-height: 0;
    padding: calc(22px + 42 * var(--g)) 20px 6px;
    background: radial-gradient(closest-side, rgba(255, 224, 180, 0.22), rgba(255, 224, 180, 0));
  }
  .tipped header {
    padding-top: calc(66px + 20 * var(--g));
  }
  h1 {
    flex: 0 1 218px;
    min-height: 0;
    line-height: 0;
  }
  h1 img {
    width: auto;
    max-width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .faces {
    isolation: isolate;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .faces .coin {
    --s: calc(var(--f) * 0.6px);
    margin: 0 -1px;
  }

  .open-menu {
    position: absolute;
    right: max(20px, env(safe-area-inset-right));
    top: calc(14px + 6 * var(--g));
  }
  .tip {
    position: absolute;
    z-index: 1;
    left: 20px;
    top: calc(14px + 6 * var(--g));
    width: calc(100% - 100px);
    max-width: 300px;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 3px 0 3px 12px;
    border-radius: 4px;
    background: var(--dark);
    box-shadow: inset 0 0 0 1.5px #ddcfa5, 0 3px 0 var(--edge), 0 7px 9px rgba(0, 0, 0, 0.6);
    font-size: 13.5px;
    line-height: 17px;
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

  .foot {
    display: grid;
    gap: calc(16px + 5 * var(--g));
    padding: calc(22px + 7 * var(--g)) max(24px, 50% - 216px)
      calc(24px + 8 * var(--g) + env(safe-area-inset-bottom));
  }
  label {
    display: block;
    margin: 0 4px calc(3px + 2 * var(--g));
    font-size: 17px;
    line-height: 22px;
  }
  .foot .big {
    min-height: calc(54px + 10 * var(--g));
  }

  .over {
    position: absolute;
    z-index: 5;
    inset: 0;
    display: grid;
    padding: 24px 20px;
    overflow: hidden auto;
  }
  .over > .veil {
    position: fixed;
    z-index: 0;
  }
  .menu-window {
    position: relative;
    z-index: 1;
    width: min(100%, 380px);
    margin: auto;
  }

  /* so that "Streamer mode" keeps its one line */
  @media (max-width: 359px) {
    .menu-window :global(.row) {
      gap: 9px;
      padding-inline: 13px;
      font-size: 16px;
    }
  }

  @media (max-width: 899px) {
    .faces .coin:nth-child(-n + 2),
    .faces .coin:nth-child(n + 8) {
      display: none;
    }
  }

  /* A computer: --q is one pixel of a window of 1300 x 900 */
  @media (min-width: 900px) {
    .home {
      --q: min(100vw / 1300, 100dvh / 900);
    }
    header {
      justify-content: center;
      gap: calc(34 * var(--q));
      padding: calc(24 * var(--q));
    }
    h1 {
      flex-basis: calc(415 * var(--q));
    }
    .faces .coin {
      --s: calc(var(--f) * var(--q));
    }
    .open-menu {
      right: calc(30 * var(--q));
      top: calc(28 * var(--q));
    }
    .foot {
      grid-template-columns: 1.1fr 1fr 1fr;
      align-items: end;
      gap: calc(26 * var(--q));
      padding: calc(34 * var(--q)) max(32px, 50% - 590 * var(--q)) calc(42 * var(--q));
    }
    .foot .big {
      min-height: max(54px, 68 * var(--q));
    }
    .menu-window {
      margin: calc(64 * var(--q)) calc(10 * var(--q)) auto auto;
    }
  }
</style>
