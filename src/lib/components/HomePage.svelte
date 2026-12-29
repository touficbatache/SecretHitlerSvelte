<script lang="ts">
  import Icon from "@iconify/svelte"
  import { backInOut } from "svelte/easing"
  import { scale } from "svelte/transition"

  import { goto, invalidateAll } from "$app/navigation"
  import { page } from "$app/stores"
  import { DIMMED_BUTTON, ORANGE_BUTTON } from "$lib/buttons"
  import { clickOutside } from "$lib/click_outside"
  import InstallHint from "$lib/components/InstallHint.svelte"
  import LoadFailed from "$lib/components/LoadFailed.svelte"
  import Logo from "$lib/components/Logo.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import Rules from "$lib/components/Rules.svelte"
  import SimpleIconButton from "$lib/components/SimpleIconButton.svelte"
  import TwoPaneView from "$lib/components/TwoPaneView.svelte"
  import { isDesktop } from "$lib/design/desktop"
  import type { HomeChoice } from "$lib/design/home_menu"
  import { rtdb, setUserName, signOut } from "$lib/firebase"
  import { install, isInstallable } from "$lib/install"
  import { loginPath } from "$lib/join_link"
  import { setNewLook, usesNewLook } from "$lib/new_look"
  import { cleanNickname, isComposing } from "$lib/nickname"
  import { loadWins, playerWins } from "$lib/player_wins"
  import { saveUserSetting } from "$lib/user_settings"

  // The home page, for everybody: signed out, it says what the game is, and its two buttons ask to
  // sign in. Its address is in routes/(home).

  const isNewLook: boolean = usesNewLook()

  $: isSignedIn = $page.data.user !== undefined

  // Each time the page opens, a game may have ended. Only the new look shows them.
  $: uid = $page.data.user?.uid
  $: if (isNewLook && uid !== undefined) loadWins()

  // The new look changes the nickname in My profile: what follows about it is for today's
  let btnMenu: HTMLButtonElement
  let inputName: string | undefined
  let nameError: string = ""
  let isUpdatingUserName: boolean = false
  let isMenuOpen: boolean = false
  let isRulesOpen: boolean = false
  let isModifyingStreamerMode: boolean = false

  // The field starts from the saved name, and shows a new one when it's saved, here or in the
  // window that asks newcomers for it (see +layout.svelte). It goes through a variable of its own
  // so that the app's data reloading with the same name doesn't undo what the player is typing.
  $: savedName = $page.data.user?.name
  $: inputName = savedName

  $: hasModifiedName = inputName !== savedName

  async function saveName() {
    if (!hasModifiedName) return
    // Still being typed, on a phone, until the field loses the focus
    inputName = cleanNickname(inputName ?? "")
    if (inputName.length === 0) return
    if (inputName === $page.data.user?.googleName) {
      nameError = "Choose something other than your Google name."
      return
    }
    nameError = ""
    isUpdatingUserName = true
    if (!(await setUserName(inputName))) {
      nameError = "Couldn't save your nickname. Try again."
    }
    isUpdatingUserName = false
  }

  async function toggleStreamerMode() {
    const uid: string | undefined = $page.data.user?.uid
    if (uid === undefined) return
    isModifyingStreamerMode = true
    try {
      await saveUserSetting(rtdb, uid, "streamerMode", !$page.data.streamerModeEnabled)
      await invalidateAll()
    } catch (error) {
      console.error("Couldn't save streamer mode:", error)
    }
    isModifyingStreamerMode = false
  }

  // On iPhones and iPads, only the player can add the app to the Home Screen
  let isInstallStepsOpen: boolean = false

  /** What the lines of the new look's menus do. */
  const MENU_ACTIONS: Record<HomeChoice, () => unknown> = {
    signIn: () => goto("/login"),
    rules: () => (isRulesOpen = true),
    profile: () => goto("/profile"),
    history: () => goto("/history"),
    account: () => goto("/account"),
    install: () => ($isInstallable ? install() : (isInstallStepsOpen = true)),
    signOut,
  }

  /** Signed out, straight to the sign-in window, over this page: those pages would only send there. */
  function openGame(path: "/createGame" | "/joinGame"): Promise<void> {
    return goto(isSignedIn ? path : loginPath(path))
  }

  function chooseInMenu({ detail }: CustomEvent<HomeChoice>) {
    MENU_ACTIONS[detail]()
  }
</script>

{#if isNewLook}
  <!-- Loaded only then: nobody else downloads its pictures -->
  {#await import("$lib/design/screens/Home.svelte") then { default: Home }}
    <Home
      areWinsLoading={$playerWins.isLoading}
      isSavingStreamer={isModifyingStreamerMode}
      {isSignedIn}
      isStreamer={$page.data.streamerModeEnabled}
      name={savedName}
      on:choose={chooseInMenu}
      on:create={() => openGame("/createGame")}
      on:join={() => openGame("/joinGame")}
      on:toggleStreamer={toggleStreamerMode}
      wins={$playerWins.wins}
    />
  {:catch}
    <LoadFailed />
  {/await}

  <Rules bind:open={isRulesOpen} />
  {#if isInstallStepsOpen}
    {#await import("$lib/design/screens/InstallSteps.svelte") then { default: InstallSteps }}
      <InstallSteps on:close={() => (isInstallStepsOpen = false)} />
    {/await}
  {/if}
{:else}
  <div class="relative w-full h-full">
    <InstallHint />

    <!-- On narrow phones, the menu is too wide to open beside its button: it opens below -->
    <div
      class="absolute right-0 flex items-start max-[389px]:flex-col-reverse max-[389px]:items-end"
    >
      {#if isMenuOpen}
        <!-- As high as the page at most, less its margins: it scrolls on small phones -->
        <div
          class="relative z-50 max-h-[calc(100dvh-1.75rem)] max-[389px]:max-h-[calc(100dvh-5.5rem)] md:max-h-[calc(100dvh-9.75rem)] overflow-y-auto flex flex-col gap-4 mt-3.5 max-[389px]:mt-0 max-[389px]:mr-2 py-4 px-3 bg-neutral-800 shadow-frame rounded-lg max-[429px]:[&_button]:!px-2.5"
          transition:scale={{ duration: 200, easing: backInOut, start: 0.9 }}
          use:clickOutside={{ callback: () => (isMenuOpen = false), excluded: [btnMenu] }}
        >
          {#if isSignedIn}
            <PlayfulButton icon="fa:th-list" on:click={() => goto("/history")} size="small"
              >Game history</PlayfulButton
            >
            <PlayfulButton
              colors={!$page.data.streamerModeEnabled ? DIMMED_BUTTON : ORANGE_BUTTON}
              enabled={!isModifyingStreamerMode}
              icon="fa:video-camera"
              on:click={toggleStreamerMode}
              size="small"
              >Streamer mode: {!$page.data.streamerModeEnabled ? "off" : "on"}</PlayfulButton
            >
          {:else}
            <PlayfulButton icon="fa:user" on:click={() => goto("/login")} size="small"
              >Sign in</PlayfulButton
            >
          {/if}
          <!-- Beta switch: goes away with this look -->
          <PlayfulButton
            colors={DIMMED_BUTTON}
            icon="fa:paint-brush"
            on:click={() => setNewLook(true)}
            size="small">New design (beta): off</PlayfulButton
          >
          <!-- End of the beta switch -->
          <div class="shrink-0 h-0.25 mt-1 mx-2 bg-neutral-50/30" />
          <PlayfulButton
            icon="fa:question-circle"
            on:click={() => {
              isMenuOpen = false
              isRulesOpen = true
            }}
            size="small">How to play</PlayfulButton
          >
          {#if isSignedIn}
            {#if $isInstallable && !$isDesktop}
              <!-- On a computer, it is at the bottom of the page -->
              <PlayfulButton
                icon="fa:download"
                on:click={() => {
                  isMenuOpen = false
                  install()
                }}
                size="small">Install app</PlayfulButton
              >
            {/if}
            <div class="shrink-0 h-0.25 mt-1 mx-2 bg-neutral-50/30" />
            <PlayfulButton icon="fa:user" on:click={() => goto("/account")} size="small"
              >My account</PlayfulButton
            >
            <PlayfulButton
              icon="fa:sign-out"
              on:click={() => {
                // The page stays, for signed-out visitors
                isMenuOpen = false
                signOut()
              }}
              size="small">Sign out</PlayfulButton
            >
          {/if}
        </div>
      {/if}
      <SimpleIconButton
        aria-label="Menu"
        bind:btn={btnMenu}
        classes="m-4"
        icon="fa:bars"
        on:click={() => (isMenuOpen = !isMenuOpen)}
      />
    </div>

    <!-- Less space on short phones, or in Safari on most iPhones: both buttons have to fit -->
    <TwoPaneView
      class="h-full py-24 md:px-12 [@media(max-width:767px)_and_(max-height:720px)]:pt-14 [@media(max-width:767px)_and_(max-height:720px)]:pb-5"
    >
      <div
        class="w-full h-full flex items-center px-6 [@media(max-width:767px)_and_(max-height:600px)]:px-24"
        slot="first"
      >
        <Logo />
      </div>

      <div
        class="w-full h-full flex flex-col justify-end gap-16 [@media(max-width:767px)_and_(max-height:720px)]:gap-7 md:justify-around md:gap-5 items-center px-10"
        slot="second"
      >
        {#if isSignedIn}
          <div class="w-full flex flex-col gap-0.5">
            <label class="px-4" for="nickname">Your nickname</label>
            <div class="relative w-full flex gap-3">
              <input
                id="nickname"
                bind:value={inputName}
                class="z-20 w-full bg-[#5b5b5b] focus:bg-[#2c2c2c] disabled:bg-[#434343] border-2 border-opacity-50 focus:border-opacity-70 disabled:border-opacity-30 rounded-md text-2xl font-bold text-white text-opacity-70 focus:text-opacity-90 disabled:text-opacity-50 px-4 py-2 outline-none transition-all duration-200 ease-material-deceleration"
                class:mr-32={hasModifiedName && (inputName?.length ?? 0) > 0}
                class:mr-16={hasModifiedName && inputName?.length === 0}
                class:border-white={(inputName?.length ?? 0) > 0}
                class:border-red-500={inputName?.length === 0}
                autocapitalize="none"
                dir="auto"
                disabled={isUpdatingUserName}
                on:compositionend={() => (inputName = cleanNickname(inputName ?? ""))}
                on:input={(event) => {
                  nameError = ""
                  if (!isComposing(event)) inputName = cleanNickname(inputName ?? "")
                }}
              />
              <button
                aria-label="Undo"
                class="z-10 absolute flex justify-center items-center w-[52px] h-[52px] aspect-square bg-[#5b5b5b] enabled:hover:bg-[#2c2c2c] disabled:bg-[#434343] border-2 border-white border-opacity-50 enabled:hover:border-opacity-70 disabled:border-opacity-30 text-white text-opacity-90 disabled:text-opacity-50 rounded-md transition-all duration-200 ease-material-deceleration"
                class:right-16={(inputName?.length ?? 0) > 0}
                class:right-0={inputName?.length === 0}
                disabled={isUpdatingUserName}
                on:click={() => {
                  nameError = ""
                  inputName = savedName
                }}
              >
                <Icon icon="fa:undo" />
              </button>
              <button
                aria-label="Save nickname"
                class="absolute right-0 flex justify-center items-center w-[52px] h-[52px] aspect-square bg-white bg-opacity-30 enabled:hover:bg-opacity-10 disabled:bg-opacity-20 border-2 border-white border-opacity-50 enabled:hover:border-opacity-70 disabled:border-opacity-30 text-white text-opacity-90 disabled:text-opacity-50 rounded-md transition duration-200 ease-material-deceleration"
                disabled={inputName?.length === 0 || isUpdatingUserName}
                on:click={saveName}
              >
                <Icon icon="fa:check" />
              </button>
            </div>
            {#if nameError.length > 0}
              <span class="px-4 text-[#B71C1C]" role="alert">Error: {nameError}</span>
            {/if}
          </div>
        {:else}
          <p class="text-lg text-center [text-wrap:balance]">
            The social deduction board game, online with your friends!
            <span class="block text-sh-yellow-500">From 5 to 10 players</span>
          </p>
        {/if}
        <div class="w-full flex flex-col gap-5">
          <PlayfulButton extraClasses="w-full" on:click={() => goto("/createGame")}>
            Create game
          </PlayfulButton>
          <PlayfulButton extraClasses="w-full" on:click={() => goto("/joinGame")}>
            Join game
          </PlayfulButton>
        </div>
      </div>
    </TwoPaneView>

    {#if $isInstallable && $isDesktop}
      <div class="fixed right-4 bottom-4">
        <PlayfulButton icon="fa:download" on:click={install} size="small">Install app</PlayfulButton
        >
      </div>
    {/if}

    <Rules bind:open={isRulesOpen} />
  </div>
{/if}
