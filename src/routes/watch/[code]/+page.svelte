<script lang="ts">
  import Icon from "@iconify/svelte"
  import { Canvas } from "@threlte/core"
  import { type Readable, readable } from "svelte/store"

  import { goto } from "$app/navigation"
  import { page } from "$app/stores"
  import { boardText } from "$lib/board"
  import Decor from "$lib/components/Decor.svelte"
  import GameEnding from "$lib/components/GameEnding.svelte"
  import GameplayScene from "$lib/components/GameplayScene.svelte"
  import MomentBanner from "$lib/components/MomentBanner.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import VoteView from "$lib/components/VoteView.svelte"
  import { rtdb } from "$lib/firebase"
  import { type GameData, watchedGameStore } from "$lib/game_data"
  import { winningTeam } from "$lib/game_ending"
  import { executionText, type Moment, pauseMoment, recentEnactment } from "$lib/moments"
  import { statusText } from "$lib/status_text"

  // A public game, for someone who isn't playing in it. This isn't one of the game routes (see
  // routing.ts): a spectator has no presence, never moves the game on, and keeps their own current
  // game. The screens the players choose on aren't here, only what everyone at the table sees.

  const code: string | undefined = $page.data.codeToWatch

  const watchedGame: Readable<GameData | null | undefined> =
    code !== undefined ? watchedGameStore(() => rtdb, code) : readable(null)

  $: game = $watchedGame ?? undefined

  $: hasGameEnded = game?.status === "gameEnded"
  $: isVoteOpen = game?.subStatus === "election_voting"
  $: hasWindow = hasGameEnded || isVoteOpen || game?.subStatus === "election_votingEnded"

  // Minimizing only lasts for the current phase, so a new phase always opens its window
  let isMinimized: boolean = false
  let minimizedSubStatus: string | undefined
  $: if (isMinimized && game?.subStatus !== minimizedSubStatus) {
    isMinimized = false
  }

  function minimize() {
    minimizedSubStatus = game?.subStatus
    isMinimized = true
  }

  $: executedPlayer = game?.players.all.find(
    (player) => player.id === game?.currentSession?.executedPlayerId,
  )
  // The players see the intro meanwhile: it shows their roles, so there is nothing to watch yet
  $: status =
    game?.status === "settingUp"
      ? "The players are discovering their roles"
      : executedPlayer !== undefined && !hasGameEnded
      ? executionText(executedPlayer)
      : statusText(game?.subStatus)

  $: pause = pauseMoment(game)
  const enacted: Readable<Moment | undefined> = recentEnactment(watchedGame)
</script>

{#if game !== undefined && code !== undefined}
  <Decor
    gameCode={code}
    gameData={game}
    streamerModeEnabled={$page.data.streamerModeEnabled === true}
    watching={true}
  >
    <Canvas>
      <GameplayScene
        disablePan={true}
        disableRotation={true}
        electionTracker={game.electionTracker}
        playerCount={game.players.all.length}
        policies={game.policies}
      />
    </Canvas>

    {#if !hasWindow && status !== undefined}
      <div class="absolute inset-x-6 bottom-36 md:bottom-6 flex md:justify-center">
        <p
          class="w-full md:w-auto px-4 py-2 shadow-frame bg-[#141414] rounded-lg text-center"
          role="status"
        >
          {status}
        </p>
      </div>
    {:else if hasWindow && isMinimized}
      <button
        class="absolute inset-x-6 bottom-36 md:bottom-6 flex md:justify-center items-center gap-4 px-4 py-2 shadow-frame bg-[#141414] rounded-lg"
        on:click={() => (isMinimized = false)}
      >
        <Icon icon="fa:window-restore" />
        {status}
      </button>
    {/if}

    <VoteView
      currentSession={game.currentSession}
      on:minimize={minimize}
      open={hasWindow && !hasGameEnded && !isMinimized}
      players={game.players}
      waiting={isVoteOpen}
    />

    <GameEnding
      board={game.policies.board}
      gameCode={code}
      on:minimize={minimize}
      open={hasGameEnded && !isMinimized}
      players={game.players}
      watching={true}
      winningTeam={winningTeam(game)}
    />

    <!-- The board above is a picture: the same for screen readers, and for the tests -->
    <p class="sr-only" data-phase={game.subStatus ?? game.status} data-rev={game.rev}>
      {boardText(game.policies.board, game.electionTracker)}
    </p>

    <div
      class="pointer-events-none absolute inset-x-6 top-36 md:top-6 z-max flex flex-col items-center"
    >
      {#if pause !== undefined}
        <MomentBanner moment={pause} until={game.pendingTransition?.at} />
      {:else if $enacted !== undefined && !hasGameEnded}
        <MomentBanner moment={$enacted} />
      {/if}
    </div>
  </Decor>
{:else if $watchedGame === undefined}
  <PlayfulSpinner color="#fff" />
{:else}
  <div
    class="w-full h-full flex flex-col justify-center items-center gap-5 px-6 text-center text-lg md:text-xl"
  >
    <span role="alert">This game isn't open to spectators</span>
    <PlayfulButton on:click={() => goto("/")} size="small">Home</PlayfulButton>
  </div>
{/if}
