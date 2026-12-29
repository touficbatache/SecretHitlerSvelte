<script lang="ts">
  import "../app.postcss"
  import { onDestroy, onMount, setContext } from "svelte"
  import { type Readable, writable, type Writable } from "svelte/store"

  import type { LayoutData } from "./$types"

  import { browser } from "$app/environment"
  import { beforeNavigate, goto, onNavigate } from "$app/navigation"
  import { page } from "$app/stores"
  import { hasPhoneToConfirm, hasVerifiedEmail } from "$lib/account"
  import * as ApiClient from "$lib/api_client"
  import { historyPath } from "$lib/archive"
  import { serverNow, trackServerClock } from "$lib/clock"
  import EmailGate from "$lib/components/EmailGate.svelte"
  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulTextField from "$lib/components/PlayfulTextField.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import { listenForAuthChanges, rtdb, setUserName } from "$lib/firebase"
  import { type GameData, gameDataStore } from "$lib/game_data"
  import { liveReactions } from "$lib/live_reactions"
  import { isVerifyingEmail, readPasswordResetEmail } from "$lib/local_session"
  import { hasNewLook, usesNewLook } from "$lib/new_look"
  import { cleanNickname, isComposing, nicknameProblem } from "$lib/nickname"
  import { setPageThere } from "$lib/opening"
  import { fadeInWhatComesLate, isSlow, leavePage, whenGone } from "$lib/page_transition"
  import { trackPresence } from "$lib/presence"
  import {
    canAskForNickname,
    isGameRoute,
    isStandalonePage,
    needsVerifiedEmail,
    routeForPhase,
  } from "$lib/routing"
  import { createTransitionDriver, type TransitionDriver } from "$lib/transition_driver"

  export let data: LayoutData

  const contentOverflow: Writable<boolean> = writable(false)
  setContext("contentOverflow", contentOverflow)

  const contentShiftRight: Writable<boolean> = writable(false)
  setContext("contentShiftRight", contentShiftRight)

  let nickname: string = ""
  let error: string = ""
  let isSavingNickname: boolean = false

  async function saveNickname() {
    nickname = cleanNickname(nickname)
    error = nicknameProblem(nickname, data.user?.googleName) ?? ""
    if (error !== "") return
    isSavingNickname = true
    // Once it is saved, the window closes because the player has a name
    if (!(await setUserName(nickname))) {
      error = "Couldn't save your nickname. Try again."
    }
    isSavingNickname = false
  }

  // Another newcomer may sign in on this device: they start from an empty field
  $: if (data.user === undefined) {
    nickname = ""
  }

  // Where a game starts, a player without a verified email sees EmailGate in place of the page,
  // which hasn't started yet. It stays until its last step: the email is verified before that.
  // Another account starts from the beginning.
  let isEmailGateOpen: boolean = false
  let emailGateUserId: string | undefined
  $: {
    if (data.user?.uid !== emailGateUserId || !needsVerifiedEmail($page.route.id)) {
      isEmailGateOpen = false
      emailGateUserId = data.user?.uid
    }
    if (
      data.user !== undefined &&
      needsVerifiedEmail($page.route.id) &&
      (!hasVerifiedEmail(data.user) ||
        isVerifyingEmail() ||
        hasPhoneToConfirm(data.user, readPasswordResetEmail()))
    ) {
      isEmailGateOpen = true
    }
  }

  $: isNicknameAsked =
    data.user !== undefined &&
    data.user.name === undefined &&
    !isEmailGateOpen &&
    canAskForNickname($page.route.id)

  /** The new look has no frame around the page. EmailGate, which takes its place, has it too. */
  $: isNewLookShown =
    $page.route.id === "/design/[screen]" ||
    (browser && usesNewLook() && (isEmailGateOpen || hasNewLook($page.route.id)))

  // Firebase was started by the layout's load (see +layout.ts), except on a page without a server.
  // No link leads to or from such a page, so this can't change later.
  const hasServer: boolean = !isStandalonePage($page.route.id)
  if (browser && hasServer) {
    trackServerClock(rtdb)
  }

  const stopListeningForAuth: (() => void) | undefined = hasServer
    ? listenForAuthChanges()
    : undefined

  // One store for the whole app, following the current game: pages read it from the context
  const gameCode: Writable<string | undefined> = writable(undefined)
  const gameData: Readable<GameData | undefined> = gameDataStore(() => rtdb, gameCode)
  setContext("gameData", gameData)
  setContext(
    "reactions",
    liveReactions(() => rtdb, gameCode),
  )

  $: if (browser) {
    ApiClient.init(data.apiURL)
  }

  $: if (browser) {
    gameCode.set(data.user?.uid !== undefined ? data.gameCode : undefined)
  }

  // A game that everyone left for days is archived without an end: there is nothing to come back to
  // but its last state, which the Game history shows
  $: abandonedKey =
    $gameData?.place === "archived" && $gameData.status !== "gameEnded" ? $gameData.key : undefined
  $: if (browser && isGameRoute($page.route.id) && abandonedKey !== undefined) {
    ApiClient.leaveGameFor(historyPath(abandonedKey))
  }

  // The only place that moves players between the game pages, following the game's status. Not while
  // the page is changing: the data comes first, and a player who just left would be sent home.
  $: isPageUpToDate = $page.data.gameCode === data.gameCode
  $: if (browser && isPageUpToDate && isGameRoute($page.route.id) && abandonedKey === undefined) {
    const target: string | undefined = routeForPhase(data.gameCode, $gameData?.status)
    if (target !== undefined && target !== $page.route.id) {
      goto(target, { replaceState: true })
    }
  }

  // The loading screen waits for this. On a game's page there is nothing to see before the game
  let isMounted: boolean = false
  onMount(() => (isMounted = true))
  $: isGameShown = routeForPhase(data.gameCode, $gameData?.status) === $page.route.id
  $: setPageThere(isMounted && (!isGameRoute($page.route.id) || isGameShown))

  if (browser && usesNewLook()) {
    beforeNavigate(leavePage)
    onNavigate(whenGone)
    onDestroy(fadeInWhatComesLate())
  }

  // Presence lives here rather than in each game page, so moving between the waiting room,
  // the intro and the gameplay keeps the player connected instead of briefly disconnecting.
  let presenceKey: string | undefined
  let stopPresence: (() => void) | undefined

  $: if (browser) {
    updatePresence(
      isGameRoute($page.route.id) && data.gameCode !== undefined && data.user?.uid !== undefined
        ? { gameCode: data.gameCode, userId: data.user.uid }
        : undefined,
    )
  }

  function updatePresence(target: { gameCode: string; userId: string } | undefined) {
    const key: string | undefined = target && `${target.gameCode}/${target.userId}`
    if (key === presenceKey) return

    stopPresence?.()
    stopPresence = target && trackPresence(rtdb, target.gameCode, target.userId)
    presenceKey = key
  }

  // When a pause between phases is over, ask the server to move the game on
  const transitionDriver: TransitionDriver = createTransitionDriver(ApiClient.advance, serverNow)

  $: if (browser) {
    transitionDriver.follow(
      isGameRoute($page.route.id) && data.user?.uid !== undefined ? data.gameCode : undefined,
      $gameData?.pendingTransition?.at,
    )
  }

  onDestroy(() => {
    stopListeningForAuth?.()
    stopPresence?.()
    transitionDriver.stop()
  })
</script>

<!-- h-dvh: on iPhone, h-screen goes on behind Safari's bottom bar. It stays for older browsers,
  and needs "supports" on the other one: Tailwind writes it last, so it would win -->
<div
  class="w-screen h-screen supports-[height:100dvh]:h-dvh {isNewLookShown
    ? ''
    : 'bg-checkerboard bg-center bg-cover md:bg-136 md:px-56 md:py-16 transition-all duration-500 ease-out'}"
  class:md:px-56={!$contentShiftRight && !isNewLookShown}
  class:md:pl-96={$contentShiftRight && !isNewLookShown}
  class:md:pr-16={$contentShiftRight && !isNewLookShown}
>
  {#if $isSlow}
    <div class="new-look absolute inset-0 grid place-items-center">
      <span aria-label="Loading" role="status"><Icon name="spinner" size={48} /></span>
    </div>
  {/if}
  <main
    class="w-full h-full mx-auto flex justify-center items-center {isNewLookShown
      ? ''
      : 'md:frame-indented md:bg-[#141414]'}"
    class:relative={!$contentOverflow}
    class:overflow-hidden={!$contentOverflow}
  >
    {#if isEmailGateOpen && data.user !== undefined}
      <!-- Another player starts from the first step -->
      {#key data.user.uid}
        <EmailGate
          gameCode={data.gameCode}
          on:done={() => (isEmailGateOpen = false)}
          user={data.user}
        />
      {/key}
    {:else}
      <slot />
    {/if}
  </main>

  {#if isNewLookShown}
    {#if isNicknameAsked}
      {#await import("$lib/design/later").then(({ loadNickname }) => loadNickname()) then Nickname}
        <svelte:component
          this={Nickname}
          bind:error
          bind:nickname
          isSaving={isSavingNickname}
          on:save={saveNickname}
        />
      {/await}
    {/if}
    <!-- OLD LOOK -->
  {:else}
    <FloatingWindow
      allowDismiss={false}
      classes="w-full md:w-auto px-10 md:px-0"
      open={isNicknameAsked}
    >
      <div class="py-6 flex flex-col shadow-frame-glowing bg-neutral-900 rounded-lg">
        <div class="flex flex-col gap-6 px-6">
          <span>Your teammates still can't recognize you!</span>
          <span>Choose a nickname 😎</span>
          <div class="flex flex-col">
            <PlayfulTextField
              bind:value={nickname}
              disabled={isSavingNickname}
              label="Your nickname"
              on:compositionend={() => (nickname = cleanNickname(nickname))}
              on:input={(event) => {
                error = ""
                if (!isComposing(event)) nickname = cleanNickname(nickname)
              }}
              type="text"
            />
            {#if error.length > 0}
              <span class="text-[#B71C1C]" role="alert">Error: {error}</span>
            {:else}
              <span class="opacity-80">2 to 10 letters or digits</span>
            {/if}
          </div>
          <PlayfulButton
            enabled={!isSavingNickname}
            extraClasses="w-fit self-end"
            on:click={saveNickname}
            size="small"
          >
            Save
          </PlayfulButton>
        </div>
      </div>
    </FloatingWindow>
    <!-- END OF OLD LOOK -->
  {/if}
</div>
