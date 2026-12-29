<script lang="ts">
  import Icon from "@iconify/svelte"
  import { getContext, onDestroy, onMount } from "svelte"
  import { quartOut } from "svelte/easing"
  import type { Writable } from "svelte/store"
  import { fade } from "svelte/transition"

  import * as ApiClient from "$lib/api_client"
  import { DARK_BUTTON, DIMMED_BUTTON, ORANGE_BUTTON } from "$lib/buttons"
  import { copyToClipboard } from "$lib/clipboard"
  import ElevatedText from "$lib/components/ElevatedText.svelte"
  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import PaperBack from "$lib/components/PaperBack.svelte"
  import PinInput from "$lib/components/PinInput.svelte"
  import Players from "$lib/components/Players.svelte"
  import PlayerView from "$lib/components/PlayerView.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulIconButton from "$lib/components/PlayfulIconButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import Rules from "$lib/components/Rules.svelte"
  import type { Character } from "$lib/design/characters"
  import type { GameData } from "$lib/game_data"
  import { createHold, type Hold } from "$lib/hold"
  import type { Player } from "$lib/player"
  import { PUBLIC_ICON } from "$lib/public_icon"
  import { teamPanelPlayers } from "$lib/teams"
  import { createTimers, type Timers } from "$lib/timers"

  const timers: Timers = createTimers()

  export let gameCode: string
  export let gameData: GameData | undefined
  export let streamerModeEnabled: boolean
  /** What leaving does, and its name, if this isn't the player's current game (see GameViewer). */
  export let leave: (() => unknown) | undefined = undefined
  export let leaveLabel: string | undefined = undefined
  /** For someone who only watches: there is no player on this device. */
  export let watching: boolean = false
  /** The page shows the new look's table, which has its own bars: only the windows stay. */
  export let isNewLook: boolean = false

  const contentOverflow: Writable<boolean> = getContext("contentOverflow") as Writable<boolean>
  const contentShiftRight: Writable<boolean> = getContext("contentShiftRight") as Writable<boolean>

  // In streamer mode, the game code only shows while "Reveal" is held down
  let revealGameCode: boolean = false
  const revealHold: Hold = createHold((held: boolean) => (revealGameCode = held))
  let copyGameCodeSuccess: boolean = false

  let innerWidth: number
  let infoOpen: boolean = false
  let rulesOpen: boolean = false

  let showPublicVisibilityStreamerModeWarning: boolean = false
  let modifyingGameVisibility: boolean = false

  let showLeaveWarning: boolean = false
  let showLeavingLoading: boolean = false

  // The teams as the "Game info" window lists them: pictures only, in an order that says nothing
  let fascistsInInfo: Player[]
  $: fascistsInInfo = teamPanelPlayers(gameData?.pictures, "fascist")
  let liberalsInInfo: Player[]
  $: liberalsInInfo = teamPanelPlayers(gameData?.pictures, "liberal")

  /** For the new look: the pictures of a team, unless the owner hides them. */
  function picturesInInfo(players: Player[]): Character[] {
    return gameData?.settings?.hidePicsGameInfo === true
      ? []
      : players.map((player) => player.assetReference as Character)
  }

  $: isOver = gameData?.status === "gameEnded"
  /** Nothing changes any more in an archived game. */
  $: canChangeVisibility = gameData?.isOwner === true && gameData.place === "live"
  // Somebody may be asked whether to leave when the last policy is enacted
  $: if (isOver) showLeaveWarning = false
  $: leaveTitle = leaveLabel ?? (watching ? "Stop watching" : isOver ? "Leave" : "Leave for now")

  // The bar has the color of the player's team
  $: barColor = watching
    ? "#5f5a52"
    : gameData?.players.self?.role === "liberal"
    ? "#0091b3"
    : "#d60d00"

  // The bars and lists only appear once the page is open, so that they fade in
  let isMounted: boolean = false
  onMount(() => {
    isMounted = true
    $contentShiftRight = true
    $contentOverflow = true
  })

  function copyGameCode() {
    copyToClipboard(gameCode, () => {
      copyGameCodeSuccess = true
      timers.setTimeout(() => {
        copyGameCodeSuccess = false
      }, 2000)
    })
  }

  async function toggleGameVisibility(force: boolean = false) {
    if (streamerModeEnabled && gameData?.visibility === "private" && !force) {
      showPublicVisibilityStreamerModeWarning = true
    } else {
      modifyingGameVisibility = true
      await ApiClient.setGameVisibility(
        gameCode,
        gameData?.visibility === "private" ? "public" : "private",
      )
      modifyingGameVisibility = false
    }
  }

  function askToLeave() {
    if (leave !== undefined) {
      // No ApiClient.leaveGame(): it would forget the player's own current game, if they have one
      leave()
    } else if (isOver) {
      // Nothing waits for them, and there is no game to rejoin
      leaveCurrentGame()
    } else {
      showLeaveWarning = true
    }
  }

  async function leaveCurrentGame() {
    showLeavingLoading = true
    await ApiClient.leaveGame()
    showLeavingLoading = false
  }

  onDestroy(() => {
    revealHold.release()
    $contentShiftRight = false
    $contentOverflow = false
  })
</script>

<svelte:window bind:innerWidth />

{#if isMounted && gameData?.players}
  <!-- OLD LOOK -->
  {#if innerWidth >= 768 && !isNewLook}
    <div
      class="absolute left-0 inset-y-16 w-[19rem] flex flex-col justify-between ml-16 mr-4 p-7 frame-indented bg-[#141414]"
      transition:fade={{ duration: 500, easing: quartOut }}
    >
      <Players
        cols={3}
        players={gameData?.players?.others}
        showRoles={gameData?.players?.visibleRolePlayerIds()}
      />

      <PaperBack
        contentClasses="flex justify-between items-center gap-7 px-3 py-2"
        backgroundColor={barColor}
      >
        <button
          class="w-fit h-fit justify-self-start flex p-3 rounded-full hover:scale-95 active:scale-90 hover:bg-white hover:bg-opacity-10 active:bg-white active:bg-opacity-20 transition-all duration-100 ease-material-standard"
          on:click={() => (infoOpen = !infoOpen)}
          title="Game info"
        >
          <ElevatedText weight="black">
            <Icon
              class="text-xl {gameData?.players.self?.role === 'liberal'
                ? 'text-neutral-200'
                : 'text-[#fbe1c0]'}"
              icon="fa:info-circle"
            />
          </ElevatedText>
        </button>

        {#if watching}
          <span
            class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-2"
          >
            <Icon icon="fa6-solid:eye" />
            Watching
          </span>
        {:else}
          <div class="absolute left-1/2 -translate-x-1/2 -translate-y-1/4 w-1/4 z-50">
            <PlayerView player={gameData?.players?.self} showRole={true} revealCards={true} />
          </div>
        {/if}

        <button
          class="w-fit h-fit justify-self-end flex p-3 rounded-full hover:scale-95 active:scale-90 hover:bg-white hover:bg-opacity-10 active:bg-white active:bg-opacity-20 transition-all duration-100 ease-material-standard"
          on:click={askToLeave}
          title={leaveTitle}
        >
          <ElevatedText weight="black">
            <Icon
              class="text-xl {gameData?.players.self?.role === 'liberal'
                ? 'text-neutral-200'
                : 'text-[#fbe1c0]'}"
              icon="fa:sign-out"
            />
          </ElevatedText>
        </button>
      </PaperBack>
    </div>
  {/if}
  <!-- END OF OLD LOOK -->

  <div
    class="relative w-full h-full flex flex-col justify-between md:justify-center"
    transition:fade={isNewLook ? { duration: 0 } : { delay: 500, duration: 500, easing: quartOut }}
  >
    <!-- OLD LOOK -->
    {#if !isNewLook}
      <div
        class="pointer-events-none absolute inset-x-0 top-0 px-6 py-4 block md:hidden bg-gradient-to-b from-black to-transparent"
      >
        <Players
          cols={5}
          players={gameData?.players?.others}
          showRoles={gameData?.players?.visibleRolePlayerIds()}
        />
      </div>
    {/if}
    <!-- END OF OLD LOOK -->

    <slot {askToLeave} openInfo={() => (infoOpen = true)} />

    <!-- OLD LOOK -->
    {#if !isNewLook}
      <PaperBack
        classes="!absolute inset-x-6 bottom-4 block md:hidden"
        contentClasses="flex justify-center gap-6 px-10 py-2"
        backgroundColor={barColor}
      >
        <div class="w-full flex justify-between">
          <button
            class="w-fit h-fit flex p-3 rounded-full hover:scale-95 active:scale-90 hover:bg-white hover:bg-opacity-10 active:bg-white active:bg-opacity-20 transition-all duration-100 ease-material-standard"
            on:click={() => (infoOpen = !infoOpen)}
            title="Game info"
          >
            <ElevatedText>
              <Icon class="text-2xl" icon="fa:info-circle" />
            </ElevatedText>
          </button>

          {#if watching}
            <span
              class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-2"
            >
              <Icon icon="fa6-solid:eye" />
              Watching
            </span>
          {:else}
            <div class="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-1/5 z-50">
              <PlayerView revealCards={true} player={gameData?.players?.self} showRole={true} />
            </div>
          {/if}

          <button
            class="w-fit h-fit flex p-3 rounded-full hover:scale-95 active:scale-90 hover:bg-white hover:bg-opacity-10 active:bg-white active:bg-opacity-20 transition-all duration-100 ease-material-standard"
            on:click={askToLeave}
            title={leaveTitle}
          >
            <ElevatedText>
              <Icon class="text-2xl" icon="fa:sign-out" />
            </ElevatedText>
          </button>
        </div>
      </PaperBack>
    {/if}
    <!-- END OF OLD LOOK -->

    {#if isNewLook}
      {#await import("$lib/design/screens/Table.svelte") then { GameInfo }}
        <GameInfo
          bind:isInfoOpen={infoOpen}
          bind:isLeaveAsked={showLeaveWarning}
          bind:isPublicAsked={showPublicVisibilityStreamerModeWarning}
          code={gameCode}
          fascistPictures={picturesInInfo(fascistsInInfo)}
          fascists={fascistsInInfo.length}
          isCodeCopied={copyGameCodeSuccess}
          isCodeShown={revealGameCode}
          isLeaving={showLeavingLoading}
          isOwner={canChangeVisibility}
          isPublic={gameData.visibility === "public"}
          isSavingVisibility={modifyingGameVisibility}
          isStreaming={streamerModeEnabled}
          liberalPictures={picturesInInfo(liberalsInInfo)}
          liberals={liberalsInInfo.length}
          on:copy={copyGameCode}
          on:leave={leaveCurrentGame}
          on:makePublic={() => {
            showPublicVisibilityStreamerModeWarning = false
            toggleGameVisibility(true)
          }}
          on:rules={() => {
            infoOpen = false
            rulesOpen = true
          }}
          on:toggleVisibility={() => toggleGameVisibility()}
          press={revealHold.press}
        />
      {/await}
      <!-- OLD LOOK -->
    {:else}
      <FloatingWindow
        bind:open={infoOpen}
        classes="relative max-h-full overflow-y-auto flex flex-col py-6 bg-[#141414] shadow-frame rounded-lg"
      >
        <PlayfulIconButton
          colors={DARK_BUTTON}
          extraClasses="!absolute top-4 right-4 w-8 h-7"
          icon="fa:times"
          on:click={() => (infoOpen = false)}
        />

        <span class="w-full text-center text-lg">Game info</span>

        <div class="flex flex-col gap-8 mt-4 px-6">
          <div class="grid grid-cols-2 gap-2">
            <PinInput
              activeClass="bg-sh-yellow-500 bg-opacity-70 text-sh-yellow-500 border-2 border-sh-yellow-500 border-opacity-70"
              class="col-span-2"
              hidden={streamerModeEnabled && !revealGameCode}
              inactiveClass="bg-button-500 text-sh-yellow-500"
              isEnabled={false}
              pin={gameCode}
            />

            <PlayfulButton
              colors={DARK_BUTTON}
              extraClasses={!streamerModeEnabled ? "col-span-2" : ""}
              icon={!copyGameCodeSuccess ? "ion:copy" : "fa:check"}
              on:click={copyGameCode}
              size="small"
            >
              {#if !copyGameCodeSuccess}
                &nbsp;&nbsp;Copy&nbsp;&nbsp;
              {:else}
                Copied
              {/if}
            </PlayfulButton>
            {#if streamerModeEnabled}
              <PlayfulButton
                colors={DARK_BUTTON}
                icon="ion:eye-off-sharp"
                on:mousedown={revealHold.press}
                on:touchstart={revealHold.press}
                size="small"
              >
                Reveal
              </PlayfulButton>
            {/if}
          </div>

          <div class="flex flex-col gap-2">
            <span>
              {fascistsInInfo.length} fascists
            </span>
            <Players
              players={fascistsInInfo}
              hideConnectionIssues={true}
              hideExtras={true}
              hideName={true}
              hidePlacards={true}
              hideVotes={true}
              showRoles={!gameData?.settings?.hidePicsGameInfo ? gameData?.pictures : []}
            />
          </div>

          <div class="flex flex-col gap-2">
            <span>
              {liberalsInInfo.length} liberals
            </span>
            <Players
              players={liberalsInInfo}
              hideConnectionIssues={true}
              hideExtras={true}
              hideName={true}
              hidePlacards={true}
              hideVotes={true}
              showRoles={!gameData?.settings?.hidePicsGameInfo ? gameData?.pictures : []}
            />
          </div>

          {#if canChangeVisibility}
            <PlayfulButton
              colors={gameData.visibility === "private" ? DIMMED_BUTTON : ORANGE_BUTTON}
              enabled={!modifyingGameVisibility}
              icon={PUBLIC_ICON}
              on:click={() => toggleGameVisibility()}
              size="small"
            >
              Visibility:
              {#if gameData.visibility === "private"}
                private
              {:else}
                public
              {/if}
            </PlayfulButton>
          {:else}
            <ElevatedText
              class="w-full px-3 py-1.5 text-lg tracking-wider rounded-lg opacity-70 transition-all {gameData.visibility ===
              'private'
                ? 'text-neutral-300 bg-neutral-800'
                : 'text-[#fbe1c0] bg-[#ea6148]'}"
              weight="black"
            >
              <Icon class="my-auto text-base" icon={PUBLIC_ICON} />

              Game is
              {#if gameData.visibility === "private"}
                private
              {:else}
                public
              {/if}
            </ElevatedText>
          {/if}

          <PlayfulButton
            colors={DARK_BUTTON}
            icon="fa:question-circle"
            on:click={() => {
              infoOpen = false
              rulesOpen = true
            }}
            size="small"
          >
            How to play
          </PlayfulButton>
        </div>
      </FloatingWindow>
      <!-- END OF OLD LOOK -->
    {/if}

    <!-- After the page's own windows, so that it opens over them -->
    <Rules bind:open={rulesOpen} gameType={gameData.gameType} />

    <!-- OLD LOOK -->
    {#if !isNewLook}
      <FloatingWindow
        bind:open={showPublicVisibilityStreamerModeWarning}
        classes="w-full md:w-auto px-10 md:px-0"
      >
        <div class="px-6 py-6 flex flex-col gap-4 bg-[#141414] shadow-frame rounded-lg">
          <div class="flex items-center gap-3">
            <Icon class="text-xl" icon="fa:warning" />
            <h5 class="text-xl md:text-2xl">Streamer mode is on</h5>
          </div>
          <span>No worries, you're currently mid-game, so no one will be able to join.</span>
          <span>Making your game public will allow others to watch it.</span>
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
    {/if}
    <!-- END OF OLD LOOK -->
  </div>

  <!-- OLD LOOK -->
  {#if !isNewLook}
    <FloatingWindow bind:open={showLeaveWarning} classes="w-full md:w-auto px-10 md:px-0">
      <div class="px-6 py-6 flex flex-col gap-4 bg-[#141414] shadow-frame rounded-lg">
        <div class="flex items-center gap-3">
          <Icon class="text-xl" icon="fa:warning" />
          <h5 class="text-xl md:text-2xl">Leave for now?</h5>
        </div>
        <span>The game will wait for you. Rejoin from Game history.</span>
        <div class="self-center flex gap-2 mt-2">
          <PlayfulButton on:click={() => (showLeaveWarning = false)} size="extra-small">
            Cancel
          </PlayfulButton>
          <PlayfulButton colors={DARK_BUTTON} on:click={leaveCurrentGame} size="extra-small">
            Leave for now
          </PlayfulButton>
        </div>
      </div>
    </FloatingWindow>

    <FloatingWindow
      allowDismiss={false}
      bind:open={showLeavingLoading}
      classes="flex flex-col items-center gap-5"
    >
      <PlayfulSpinner color="#fff" />

      <ElevatedText class="text-xl md:text-2xl" weight="extrabold">Leaving game...</ElevatedText>
    </FloatingWindow>
  {/if}
  <!-- END OF OLD LOOK -->
{/if}
