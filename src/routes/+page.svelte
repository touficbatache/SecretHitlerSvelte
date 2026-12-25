<script lang="ts">
  import { backInOut } from "svelte/easing"
  import { scale } from "svelte/transition"

  import { goto, invalidateAll } from "$app/navigation"
  import { page } from "$app/stores"
  import { clickOutside } from "$lib/click_outside"
  import About from "$lib/components/About.svelte"
  import InstallHint from "$lib/components/InstallHint.svelte"
  import Logo from "$lib/components/Logo.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import Rules from "$lib/components/Rules.svelte"
  import SimpleIconButton from "$lib/components/SimpleIconButton.svelte"
  import TwoPaneView from "$lib/components/TwoPaneView.svelte"
  import { rtdb, setUserName, signOut } from "$lib/firebase"
  import { canInstall, install } from "$lib/install"
  import { cleanNickname, isComposing } from "$lib/nickname"
  import { saveUserSetting } from "$lib/user_settings"

  let btnMenu: HTMLButtonElement
  let inputName: string | undefined
  let nameError: string = ""
  let isUpdatingUserName: boolean = false
  let isMenuOpen: boolean = false
  let isRulesOpen: boolean = false
  let isAboutOpen: boolean = false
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
</script>

<div class="relative w-full h-full">
  <InstallHint />

  <div class="absolute right-0 flex items-start">
    {#if isMenuOpen}
      <div
        class="relative z-50 flex flex-col gap-4 mt-3.5 py-4 px-3 bg-neutral-800 shadow-frame rounded-lg"
        transition:scale={{ duration: 200, easing: backInOut, start: 0.9 }}
        use:clickOutside={{ callback: () => (isMenuOpen = false), excluded: [btnMenu] }}
      >
        <PlayfulButton icon="fa:th-list" on:click={() => goto("/history")} size="small"
          >Game history</PlayfulButton
        >
        <PlayfulButton
          colors={!$page.data.streamerModeEnabled
            ? {
                background: "#2c2c2c",
                backgroundLight: "#2f2f2f",
                backgroundRaised: "#222222",
                reflection: "rgba(255, 255, 255, 0.3)",
                text: "#afafaf",
              }
            : {
                background: "#ea6148",
                backgroundLight: "#ef664a",
                backgroundRaised: "#bb612b",
                text: "#fbe1c0",
              }}
          enabled={!isModifyingStreamerMode}
          icon="fa:video-camera"
          on:click={toggleStreamerMode}
          size="small"
          >Streamer mode: {!$page.data.streamerModeEnabled ? "off" : "on"}</PlayfulButton
        >
        <PlayfulButton
          icon="fa:question-circle"
          on:click={() => {
            isMenuOpen = false
            isRulesOpen = true
          }}
          size="small">How to play</PlayfulButton
        >
        <PlayfulButton
          icon="fa:info-circle"
          on:click={() => {
            isMenuOpen = false
            isAboutOpen = true
          }}
          size="small">About</PlayfulButton
        >
        {#if canInstall()}
          <PlayfulButton
            icon="fa:download"
            on:click={() => {
              isMenuOpen = false
              install()
            }}
            size="small">Install app</PlayfulButton
          >
        {/if}
        <div class="h-0.25 mt-1 mx-2 bg-neutral-50/30" />
        <PlayfulButton icon="fa:sign-out" on:click={signOut} size="small">Sign out</PlayfulButton>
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

  <TwoPaneView class="h-full py-24 md:px-12">
    <div class="w-full h-full flex items-center px-6" slot="first">
      <Logo />
    </div>

    <div
      class="w-full h-full flex flex-col justify-end gap-16 md:justify-around md:gap-5 items-center px-10"
      slot="second"
    >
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
            <iconify-icon icon="fa:undo" />
          </button>
          <button
            aria-label="Save nickname"
            class="absolute right-0 flex justify-center items-center w-[52px] h-[52px] aspect-square bg-white bg-opacity-30 enabled:hover:bg-opacity-10 disabled:bg-opacity-20 border-2 border-white border-opacity-50 enabled:hover:border-opacity-70 disabled:border-opacity-30 text-white text-opacity-90 disabled:text-opacity-50 rounded-md transition duration-200 ease-material-deceleration"
            disabled={inputName?.length === 0 || isUpdatingUserName}
            on:click={saveName}
          >
            <iconify-icon icon="fa:check" />
          </button>
        </div>
        {#if nameError.length > 0}
          <span class="px-4 text-[#B71C1C]" role="alert">Error: {nameError}</span>
        {/if}
      </div>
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

  <Rules bind:open={isRulesOpen} />
  <About bind:open={isAboutOpen} />
</div>
