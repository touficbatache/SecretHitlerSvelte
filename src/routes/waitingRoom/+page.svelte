<script lang="ts">
  import Icon from "@iconify/svelte"
  import { getContext } from "svelte"
  import type { Readable } from "svelte/store"

  import { page } from "$app/stores"
  import * as ApiClient from "$lib/api_client"
  import { type GameplayApiResponse } from "$lib/api_client"
  import { DARK_BUTTON, DIMMED_BUTTON, ORANGE_BUTTON } from "$lib/buttons"
  import { copyToClipboard } from "$lib/clipboard"
  import ElevatedText from "$lib/components/ElevatedText.svelte"
  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import LoadFailed from "$lib/components/LoadFailed.svelte"
  import PinInput from "$lib/components/PinInput.svelte"
  import Players from "$lib/components/Players.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulIconButton from "$lib/components/PlayfulIconButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import Rules from "$lib/components/Rules.svelte"
  import Settings from "$lib/components/Settings.svelte"
  import SimpleButton from "$lib/components/SimpleButton.svelte"
  import { Compact } from "$lib/enums"
  import { rtdb } from "$lib/firebase"
  import type { GameData } from "$lib/game_data"
  import { joinLink } from "$lib/join_link"
  import { usesNewLook } from "$lib/new_look"
  import { PUBLIC_ICON } from "$lib/public_icon"
  import { createTimers, type Timers } from "$lib/timers"
  import { saveUserSetting, type UserSettings } from "$lib/user_settings"

  const isNewLook: boolean = usesNewLook()

  const timers: Timers = createTimers()

  const gameCode: string = $page.data.gameCode
  const gameData: Readable<GameData> = getContext("gameData") as Readable<GameData>

  let isRulesOpen: boolean = false
  let showUnjoinWarning: boolean = false
  let showUnjoiningLoading: boolean = false

  // Start from the player's saved choices, and save each change to their account
  const saved: UserSettings = { ...$page.data.settings }
  let hideAvatars: boolean = saved.hidePicsGameInfo
  let skipLongIntro: boolean = saved.skipLongIntro
  $: remember("hidePicsGameInfo", hideAvatars)
  $: remember("skipLongIntro", skipLongIntro)

  function remember(name: "hidePicsGameInfo" | "skipLongIntro", value: boolean) {
    const uid: string | undefined = $page.data.user?.uid
    if (uid === undefined || saved[name] === value) return
    saved[name] = value
    saveUserSetting(rtdb, uid, name, value).catch((error) =>
      console.error(`Couldn't save ${name}:`, error),
    )
  }

  let showPublicVisibilityStreamerModeWarning: boolean = false
  let modifyingGameVisibility: boolean = false

  let copiedGameCode: string | undefined = undefined

  let copiedLink: "copied" | "failed" | undefined = undefined

  let isStarting: boolean = false
  let startingError: string = ""

  let unjoinError: string = ""

  async function unJoin() {
    showUnjoinWarning = false
    unjoinError = ""
    showUnjoiningLoading = true
    const response: GameplayApiResponse = await ApiClient.unJoinGame(gameCode)
    showUnjoiningLoading = false
    if (response.error !== undefined) {
      // Back to the question, with what went wrong
      unjoinError = response.error.message
      showUnjoinWarning = true
    }
  }

  // In the new look, the lobby stays until the next page takes its place (see page_transition.ts)
  let lobby: GameData | undefined
  $: if ($gameData?.status === "waiting" || $gameData?.status === "deleted" || !isNewLook) {
    lobby = $gameData?.status === "waiting" ? $gameData : undefined
  }

  $: isClosed = $gameData?.place === "closed"

  function copyGameCode(gameCode: string) {
    copyToClipboard(gameCode, () => {
      copiedGameCode = gameCode
      timers.setTimeout(() => {
        copiedGameCode = undefined
      }, 2000)
    })
  }

  async function shareLink() {
    const url: string = joinLink(window.location.origin, gameCode)
    // The browser's share window shows the link, and so the game code: not on a streamer's screen
    if (navigator.share !== undefined && !$page.data.streamerModeEnabled) {
      try {
        await navigator.share({ title: "Secret Hitler", url })
        return
      } catch (error) {
        // The player closed the window without sharing
        if (error instanceof DOMException && error.name === "AbortError") return
        console.error("Couldn't share the link:", error)
      }
    }
    copyToClipboard(
      url,
      () => showCopiedLink("copied"),
      () => showCopiedLink("failed"),
    )
  }

  function showCopiedLink(result: "copied" | "failed") {
    copiedLink = result
    timers.setTimeout(() => {
      copiedLink = undefined
    }, 2000)
  }

  async function toggleGameVisibility(force: boolean = false) {
    if ($page.data.streamerModeEnabled && $gameData.visibility === "private" && !force) {
      showPublicVisibilityStreamerModeWarning = true
    } else {
      modifyingGameVisibility = true
      await ApiClient.setGameVisibility(
        gameCode,
        $gameData.visibility === "private" ? "public" : "private",
      )
      modifyingGameVisibility = false
    }
  }

  async function start() {
    startingError = ""
    isStarting = true
    const response: GameplayApiResponse = await ApiClient.startGame(
      gameCode,
      hideAvatars,
      skipLongIntro,
    )
    if (response.error) {
      isStarting = false
      startingError = response.error.message
    }
  }
</script>

{#if lobby !== undefined}
  {#if isNewLook}
    <!-- Loaded only then: nobody else downloads its pictures -->
    {#await import("$lib/design/screens/WaitingRoom.svelte") then { default: WaitingRoom }}
      <WaitingRoom
        bind:hideAvatars
        bind:isLeaveAsked={showUnjoinWarning}
        bind:isPublicAsked={showPublicVisibilityStreamerModeWarning}
        bind:skipLongIntro
        code={gameCode}
        {isClosed}
        isCodeCopied={copiedGameCode === gameCode}
        isCodeHidden={$page.data.streamerModeEnabled}
        isLeaving={showUnjoiningLoading}
        isOwner={lobby.isOwner}
        isPublic={lobby.visibility !== "private"}
        isSavingVisibility={modifyingGameVisibility}
        {isStarting}
        leaveError={unjoinError}
        linkResult={copiedLink}
        on:askLeave={() => {
          unjoinError = ""
          showUnjoinWarning = true
        }}
        on:copy={() => copyGameCode(gameCode)}
        on:create={() => ApiClient.leaveGameFor("/createGame")}
        on:home={() => ApiClient.leaveGameFor("/")}
        on:leave={unJoin}
        on:makePublic={() => {
          showPublicVisibilityStreamerModeWarning = false
          toggleGameVisibility(true)
        }}
        on:rules={() => (isRulesOpen = true)}
        on:share={shareLink}
        on:start={start}
        on:toggleVisibility={() => toggleGameVisibility()}
        ownerName={lobby.players?.owner?.name}
        players={lobby.players?.all ?? []}
        startError={startingError}
      />
    {:catch}
      <LoadFailed />
    {/await}

    <Rules bind:open={isRulesOpen} />
    <!-- OLD LOOK -->
  {:else}
    <FloatingWindow allowDismiss={false} classes="w-full md:w-auto px-10 md:px-0" open={isClosed}>
      <div class="px-6 py-6 flex flex-col gap-4 bg-[#141414] shadow-frame rounded-lg">
        <h5 class="text-xl md:text-2xl">Lobby closed</h5>
        <span>Nobody joined or left for an hour, so we closed it.</span>
        <div class="self-center flex gap-2 mt-2">
          <PlayfulButton on:click={() => ApiClient.leaveGameFor("/createGame")} size="extra-small">
            Create game
          </PlayfulButton>
          <PlayfulButton
            colors={DARK_BUTTON}
            on:click={() => ApiClient.leaveGameFor("/")}
            size="extra-small"
          >
            Home
          </PlayfulButton>
        </div>
      </div>
    </FloatingWindow>

    <FloatingWindow
      bind:open={showPublicVisibilityStreamerModeWarning}
      classes="w-full md:w-auto px-10 md:px-0"
    >
      <div class="px-6 py-6 flex flex-col gap-4 bg-[#141414] shadow-frame rounded-lg">
        <div class="flex items-center gap-3">
          <Icon class="text-xl" icon="fa:warning" />
          <h5 class="text-xl md:text-2xl">Streamer mode is on</h5>
        </div>
        <span>Are you sure you want to make your game public?</span>
        <span>Anyone will be able to join.</span>
        <div class="self-center flex gap-2 mt-2">
          <PlayfulButton
            on:click={() => (showPublicVisibilityStreamerModeWarning = false)}
            size="extra-small"
          >
            Cancel
          </PlayfulButton>
          <PlayfulButton
            colors={DARK_BUTTON}
            on:click={() => {
              showPublicVisibilityStreamerModeWarning = false
              toggleGameVisibility(true)
            }}
            size="extra-small"
          >
            Make public
          </PlayfulButton>
        </div>
      </div>
    </FloatingWindow>

    <FloatingWindow bind:open={showUnjoinWarning} classes="w-full md:w-auto px-10 md:px-0">
      <div class="px-6 py-6 flex flex-col gap-4 bg-[#141414] shadow-frame rounded-lg">
        <div class="flex items-center gap-3">
          <Icon class="text-xl" icon="fa:warning" />
          <h5 class="text-xl md:text-2xl">
            {#if $gameData.isOwner}
              You created this game
            {:else}
              You're about to leave this game
            {/if}
          </h5>
        </div>
        {#if $gameData.isOwner}
          <span>This game will be deleted and all players will be kicked out.</span>
        {/if}
        <span>Are you sure you want to continue?</span>
        {#if unjoinError.length > 0}
          <span class="text-[#B71C1C]" role="alert">Couldn't leave the game: {unjoinError}</span>
        {/if}
        <div class="self-center flex gap-2 mt-2">
          <PlayfulButton on:click={() => (showUnjoinWarning = false)} size="extra-small">
            Cancel
          </PlayfulButton>
          <PlayfulButton colors={DARK_BUTTON} on:click={unJoin} size="extra-small">
            Leave
            {#if $gameData.isOwner}
              & delete game
            {/if}
          </PlayfulButton>
        </div>
      </div>
    </FloatingWindow>

    <FloatingWindow
      allowDismiss={false}
      bind:open={showUnjoiningLoading}
      classes="flex flex-col items-center gap-5"
    >
      <PlayfulSpinner color="#fff" />

      <ElevatedText class="text-xl md:text-2xl" weight="extrabold">Leaving game...</ElevatedText>
    </FloatingWindow>

    <Rules bind:open={isRulesOpen} />

    <!-- On a large screen both are above the players: the game code is on the left -->
    <div
      class="absolute top-7 inset-x-7 md:left-auto z-20 flex justify-between gap-2 md:gap-4 whitespace-nowrap"
    >
      <SimpleButton icon="fa:question-circle" on:click={() => (isRulesOpen = true)}>
        How to play
      </SimpleButton>
      <SimpleButton
        compact={true}
        disabled={isStarting}
        icon="fa:times"
        on:click={() => {
          unjoinError = ""
          showUnjoinWarning = true
        }}
      >
        Leave
      </SimpleButton>
    </div>

    <div
      class="w-full h-full flex flex-col md:flex-row justify-evenly items-center gap-4 md:gap-20 px-6 pt-24 pb-8 md:px-16 md:py-10 overflow-y-auto"
    >
      <div
        class="w-full flex flex-col items-center gap-3 md:gap-5 md:h-full"
        class:md:justify-evenly={$gameData?.isOwner}
        class:md:justify-center={!$gameData?.isOwner}
      >
        <div class="flex flex-wrap justify-center items-center gap-x-3 gap-y-2">
          <span class="text-2xl whitespace-nowrap">Game code</span>
          <PlayfulIconButton
            colors={DARK_BUTTON}
            extraClasses="w-8 h-7 md:w-9 md:h-8 aspect-square justify-self-end"
            icon={copiedGameCode === gameCode ? "fa:check" : "ion:copy"}
            on:click={() => copyGameCode(gameCode)}
          />
          <PlayfulButton colors={DARK_BUTTON} on:click={shareLink} size="extra-small">
            {#if copiedLink === "copied"}
              Link copied
            {:else if copiedLink === "failed"}
              Couldn't copy
            {:else}
              Share link
            {/if}
          </PlayfulButton>
        </div>

        <PinInput
          hidden={$page.data.streamerModeEnabled}
          isEnabled={false}
          inactiveClass="bg-button-500 text-sh-yellow-500"
          activeClass="bg-sh-yellow-500 bg-opacity-70 text-sh-yellow-500 border-2 border-sh-yellow-500 border-opacity-70"
          pin={gameCode}
        />

        {#if $gameData?.isOwner}
          <Settings classes="hidden md:flex" bind:hideAvatars bind:skipLongIntro />

          <PlayfulButton
            colors={$gameData.visibility === "private" ? DIMMED_BUTTON : ORANGE_BUTTON}
            enabled={!modifyingGameVisibility}
            extraClasses="w-full hidden md:inline-block"
            icon={PUBLIC_ICON}
            on:click={() => toggleGameVisibility()}
            size="small"
          >
            Visibility:
            {#if $gameData.visibility === "private"}
              private
            {:else}
              public
            {/if}
          </PlayfulButton>

          <div class="w-full hidden md:block">
            <PlayfulButton
              extraClasses="w-full"
              enabled={$gameData?.players?.all?.length >= 5 && !isStarting}
              on:click={start}
            >
              {#if !isStarting}
                Start game
              {:else}
                Starting game...
              {/if}
            </PlayfulButton>

            <span>{startingError}</span>
          </div>
        {:else}
          <ElevatedText
            class="hidden md:inline-block w-full mt-6 px-3 py-1.5 text-lg tracking-wider rounded-lg opacity-70 transition-all {$gameData.visibility ===
            'private'
              ? 'text-neutral-300 bg-neutral-800'
              : 'text-[#fbe1c0] bg-[#ea6148]'}"
            weight="black"
          >
            <Icon class="my-auto text-base" icon={PUBLIC_ICON} />

            Game is
            {#if $gameData.visibility === "private"}
              private
            {:else}
              public
            {/if}
          </ElevatedText>
        {/if}
      </div>

      <div class="w-full md:h-full flex flex-col md:justify-evenly gap-5">
        <Players
          compact={Compact.mobile}
          fillRemaining={true}
          hideExtras={true}
          hidePlacards={true}
          hideVotes={true}
          highlight={true}
          players={$gameData?.players?.all}
          showCount={true}
        />

        <p class="text-center opacity-80 md:text-base">
          <span>Waiting for others to join...</span>
          <br />
          <span>Min. required: 5/10 players</span>
        </p>

        {#if $gameData?.isOwner}
          <Settings classes="md:hidden" bind:hideAvatars bind:skipLongIntro />

          <PlayfulButton
            colors={$gameData.visibility === "private" ? DIMMED_BUTTON : ORANGE_BUTTON}
            enabled={!modifyingGameVisibility}
            extraClasses="w-full md:hidden"
            icon={PUBLIC_ICON}
            on:click={() => toggleGameVisibility()}
            size="small"
          >
            Visibility:
            {#if $gameData.visibility === "private"}
              private
            {:else}
              public
            {/if}
          </PlayfulButton>

          <div class="w-full md:hidden">
            <PlayfulButton
              extraClasses="w-full"
              enabled={$gameData?.players?.all?.length >= 5 && !isStarting}
              on:click={start}
            >
              {#if !isStarting}
                Start game
              {:else}
                Starting game...
              {/if}
            </PlayfulButton>

            <span>{startingError}</span>
          </div>
        {:else}
          <ElevatedText
            class="md:hidden w-full mt-6 px-3 py-1.5 text-lg font-black tracking-wider rounded-lg opacity-70 transition-all {$gameData.visibility ===
            'private'
              ? 'text-neutral-300 bg-neutral-800'
              : 'text-[#fbe1c0] bg-[#ea6148]'}"
          >
            <Icon class="my-auto text-base" icon={PUBLIC_ICON} />

            Game is
            {#if $gameData.visibility === "private"}
              private
            {:else}
              public
            {/if}
          </ElevatedText>
        {/if}
      </div>
    </div>
    <!-- END OF OLD LOOK -->
  {/if}
{/if}
