<script lang="ts">
  import Icon from "@iconify/svelte"
  import { Canvas } from "@threlte/core"
  import { type Readable, readable } from "svelte/store"

  import { goto } from "$app/navigation"
  import { page } from "$app/stores"
  import { hasElectionSucceeded } from "$lib/ballots"
  import { boardText } from "$lib/board"
  import Decor from "$lib/components/Decor.svelte"
  import GameEnding from "$lib/components/GameEnding.svelte"
  import GameplayScene from "$lib/components/GameplayScene.svelte"
  import LoadFailed from "$lib/components/LoadFailed.svelte"
  import MomentBanner from "$lib/components/MomentBanner.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import { rtdb } from "$lib/firebase"
  import { type GameData, watchedGameStore } from "$lib/game_data"
  import { winningTeam } from "$lib/game_ending"
  import { executionText, type Moment, pauseMoment, recentEnactment } from "$lib/moments"
  import { usesNewLook } from "$lib/new_look"
  import type { Player } from "$lib/player"
  import { statusText } from "$lib/status_text"

  // A public game, for someone who isn't playing in it. This isn't one of the game routes (see
  // routing.ts): a spectator has no presence, never moves the game on, and keeps their own current
  // game. The players' windows aren't here, not even the vote's: the board stays in view, and
  // the ballots show in the list of players.

  const code: string | undefined = $page.data.codeToWatch

  const watchedGame: Readable<GameData | null | undefined> =
    code !== undefined ? watchedGameStore(() => rtdb, code) : readable(null)

  $: game = $watchedGame ?? undefined

  $: hasGameEnded = game?.status === "gameEnded"
  let isEndingOpen: boolean = true

  const isNewLook: boolean = usesNewLook()

  function statusOf(game: GameData): string | undefined {
    if (game.status === "settingUp") return "The players are discovering their roles"
    if (game.subStatus === "election_votingEnded") {
      return hasElectionSucceeded(game.currentSession, game.players.alive().length)
        ? "The Government has succeeded"
        : "The Government has failed"
    }
    const executed: Player | undefined = game.players.all.find(
      (player) => player.id === game.currentSession?.executedPlayerId,
    )
    return executed !== undefined ? executionText(executed) : statusText(game.subStatus)
  }
  $: status = game && statusOf(game)

  $: pause = pauseMoment(game)
  const enacted: Readable<Moment | undefined> = recentEnactment(watchedGame)
</script>

{#if game !== undefined && code !== undefined && isNewLook}
  <Decor
    gameCode={code}
    gameData={game}
    isNewLook
    let:askToLeave
    let:openInfo
    streamerModeEnabled={$page.data.streamerModeEnabled === true}
    watching={true}
  >
    {#await import("$lib/design/screens/Table.svelte") then look}
      {#if game !== undefined}
        <svelte:component
          this={look.default}
          gameData={game}
          on:info={openInfo}
          on:leave={askToLeave}
          title={status}
          watching
        >
          <GameEnding
            board={game.policies.board}
            gameCode={code}
            on:minimize={() => (isEndingOpen = false)}
            open={hasGameEnded && isEndingOpen}
            players={game.players}
            watching={true}
            winningTeam={winningTeam(game)}
          />

          <div
            class="messages pointer-events-none absolute inset-x-4 top-32 md:top-6 z-max flex flex-col items-center gap-3"
          >
            {#if pause !== undefined}
              <svelte:component this={look.Message} policy={pause.policy}>
                {pause.text}
              </svelte:component>
            {:else if $enacted !== undefined && !hasGameEnded}
              <svelte:component this={look.Message} policy={$enacted.policy}>
                {$enacted.text}
              </svelte:component>
            {/if}
            {#if hasGameEnded && !isEndingOpen}
              <div class="pointer-events-auto">
                <svelte:component
                  this={look.Message}
                  button
                  icon="reopen"
                  on:click={() => (isEndingOpen = true)}
                >
                  The game is over
                </svelte:component>
              </div>
            {/if}
          </div>

          <!-- The boards in words, for screen readers and for the tests -->
          <p class="sr-only" data-phase={game.subStatus ?? game.status} data-rev={game.rev}>
            {boardText(game.policies.board, game.electionTracker)}
          </p>
        </svelte:component>
      {/if}
    {:catch}
      <LoadFailed />
    {/await}
  </Decor>
{:else if game !== undefined && code !== undefined}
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

    {#if hasGameEnded && !isEndingOpen}
      <button
        class="absolute inset-x-6 bottom-36 md:bottom-6 flex md:justify-center items-center gap-4 px-4 py-2 shadow-frame bg-[#141414] rounded-lg"
        on:click={() => (isEndingOpen = true)}
      >
        <Icon icon="fa:window-restore" />
        The game is over
      </button>
    {:else if !hasGameEnded && status !== undefined}
      <div class="absolute inset-x-6 bottom-36 md:bottom-6 flex md:justify-center">
        <p
          class="w-full md:w-auto px-4 py-2 shadow-frame bg-[#141414] rounded-lg text-center"
          role="status"
        >
          {status}
        </p>
      </div>
    {/if}

    <GameEnding
      board={game.policies.board}
      gameCode={code}
      on:minimize={() => (isEndingOpen = false)}
      open={hasGameEnded && isEndingOpen}
      players={game.players}
      watching={true}
      winningTeam={winningTeam(game)}
    />

    <!-- The board above is a picture: the same for screen readers, and for the tests -->
    <p class="sr-only" data-phase={game.subStatus ?? game.status} data-rev={game.rev}>
      {boardText(game.policies.board, game.electionTracker)}
    </p>

    <!-- On a phone, below the list of players -->
    <div
      class="pointer-events-none absolute inset-x-6 top-52 md:top-6 z-max flex flex-col items-center"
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
