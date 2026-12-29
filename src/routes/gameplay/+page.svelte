<script lang="ts">
  import Icon from "@iconify/svelte"
  import { Canvas } from "@threlte/core"
  import { getContext, onDestroy, tick } from "svelte"
  import type { Readable } from "svelte/store"
  import { v4 as uuidV4 } from "uuid"

  import { browser } from "$app/environment"
  import { page } from "$app/stores"
  import * as ApiClient from "$lib/api_client"
  import { boardText } from "$lib/board"
  import ChancellorPolicyChooseView from "$lib/components/ChancellorPolicyChooseView.svelte"
  import ChooseChancellorView from "$lib/components/ChooseChancellorView.svelte"
  import Decor from "$lib/components/Decor.svelte"
  import GameEnding from "$lib/components/GameEnding.svelte"
  import GameplayScene from "$lib/components/GameplayScene.svelte"
  import LoadFailed from "$lib/components/LoadFailed.svelte"
  import MomentBanner from "$lib/components/MomentBanner.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PresidentialPowerExecution from "$lib/components/PresidentialPowerExecution.svelte"
  import PresidentialPowerInvestigation from "$lib/components/PresidentialPowerInvestigation.svelte"
  import PresidentialPowerPolicyPeek from "$lib/components/PresidentialPowerPolicyPeek.svelte"
  import PresidentialPowerSpecialElection from "$lib/components/PresidentialPowerSpecialElection.svelte"
  import PresidentPolicyChooseView from "$lib/components/PresidentPolicyChooseView.svelte"
  import PresidentReviewingVeto from "$lib/components/PresidentReviewingVeto.svelte"
  import VoteView from "$lib/components/VoteView.svelte"
  import WaitingForReconnect from "$lib/components/WaitingForReconnect.svelte"
  import { type CardMoves, cardMoves, type Failure, failure } from "$lib/design/card_moves"
  import { playMoves, sweep } from "$lib/design/moves"
  import {
    provideReconnecting,
    type ReconnectingWords,
    reconnectingWords,
  } from "$lib/design/reconnecting"
  import type Table from "$lib/design/screens/Table.svelte"
  import { closeExecutedNotice, isExecutedNoticeClosed } from "$lib/executed_notice"
  import { type ActionResult, describeFailure, type GameAction } from "$lib/game_action"
  import type { GameData } from "$lib/game_data"
  import { winningTeam } from "$lib/game_ending"
  import { inStep } from "$lib/in_step"
  import { executionText, type Moment, pauseMoment, recentEnactment } from "$lib/moments"
  import { usesNewLook } from "$lib/new_look"
  import { nameInText } from "$lib/nickname"
  import { type OfflineWatch, watchOffline } from "$lib/offline"
  import type { GameSubStatus } from "$lib/phase"
  import type { Player } from "$lib/player"
  import type { Reactions } from "$lib/reactions"
  import { statusText } from "$lib/status_text"
  import { createTimers, type Timers } from "$lib/timers"
  import { ownTurnText, playersToWaitFor } from "$lib/turn"

  const gameCode: string = $page.data.gameCode
  const live: Readable<GameData | undefined> = getContext("gameData") as Readable<
    GameData | undefined
  >

  const reactions: Reactions = getContext("reactions")

  const isNewLook: boolean = usesNewLook()

  /** In the new look, a card reaches its pile or its board before the screen changes. */
  const gameData: Readable<GameData | undefined> = isNewLook ? inStep(live, playCards) : live
  let flownPolicies: number | undefined
  let table: Table | undefined

  function countPolicies(game: GameData | undefined): number {
    return (game?.policies.board?.liberal ?? 0) + (game?.policies.board?.fascist ?? 0)
  }

  function playCards(
    before: GameData | undefined,
    after: GameData | undefined,
  ): Promise<void> | undefined {
    const moves: CardMoves | undefined = cardMoves(before, after)
    const failed: Failure | undefined = failure(before, after)
    if (failed !== undefined && table !== undefined) {
      return table.failGovernment(failed).then((hasPlayed) => {
        if (hasPlayed && failed.topPolicy !== undefined) flownPolicies = countPolicies(after)
      })
    }
    if (moves === undefined) return undefined
    return playMoves(moves).then((hasFlown) => {
      if (hasFlown) flownPolicies = countPolicies(after)
    })
  }

  // The pile and the board have their own card then
  $: $gameData?.subStatus, sweepTable()

  async function sweepTable() {
    if (!isNewLook) return
    await tick()
    sweep()
  }

  const timers: Timers = createTimers()

  let isMinimized: boolean = false
  let minimizedSubStatus: GameSubStatus | undefined

  let importantGameStatuses: (GameSubStatus | undefined)[] = [
    "election_voting",
    "presidentialPower_investigateLoyalty",
    "presidentialPower_policyPeek",
    "presidentialPower_callSpecialElection",
    "presidentialPower_execution",
  ]

  $: hasGameEnded = $gameData?.status !== undefined && $gameData.status === "gameEnded"

  // Minimizing only lasts for the current phase, so a new phase always opens its window
  $: if (isMinimized && $gameData?.subStatus !== minimizedSubStatus) {
    isMinimized = false
  }

  // Changes once per enacted policy, so it identifies the presidential power being used
  $: enactedPolicyCount = countPolicies($gameData)

  let executedPlayer: Player | undefined
  $: executedPlayer = $gameData?.players.all.find(
    (player) => player.id === $gameData?.currentSession?.executedPlayerId,
  )

  // Once the execution is done, the President has nothing left to do
  $: ownTurn = executedPlayer === undefined ? ownTurnText($gameData) : undefined
  $: isFascist = $gameData?.players.self?.membership === "fascist"
  $: isImportant = ownTurn !== undefined || importantGameStatuses.includes($gameData?.subStatus)
  $: minimizedText =
    executedPlayer !== undefined
      ? executionText(executedPlayer)
      : ownTurn ?? statusText($gameData?.subStatus)

  function minimize() {
    minimizedSubStatus = $gameData?.subStatus
    isMinimized = true
  }

  // A pause without a window shows its line until it ends. A policy enacted along with the next
  // window (a power to use, or a new election after chaos) only shows for a moment.
  $: pause = pauseMoment($gameData)
  const enacted: Readable<Moment | undefined> = recentEnactment(gameData)

  /** A move the server didn't take, kept so the player can send it again. */
  interface FailedMove {
    action: GameAction
    /** Sending it again with the same id is safe even if the server did take it. */
    actionId: string
    message: string
    canRetry: boolean
    /** What the game was asking when the move was sent (see `turn`). */
    turn: string
  }

  // A move is on its way: the windows disable their buttons until the server answers
  let isSending: boolean = false
  // The server took the discard, and the next step isn't on the screen yet: the card that left the hand
  // must not come back meanwhile
  let isSettling: boolean = false
  const SETTLING_MS: number = 2000
  let sendCount: number = 0
  // Shown when the answer is slow to come
  let sendingText: string | undefined
  let failedMove: FailedMove | undefined

  // What the game is asking of this player: it changes as soon as a move of theirs shows in the
  // game, or the game moves on without it
  $: turn = turnOf($gameData)
  $: turn, (isSettling = false)

  function turnOf(game: GameData | undefined): string {
    return [
      game?.subStatus,
      game?.presidentialPower,
      game?.pendingTransition?.at,
      game?.players.self?.vote(),
      game?.currentSession?.isVetoRefused,
    ].join("|")
  }

  // The failed move was for an earlier question: its message no longer applies
  $: if (failedMove !== undefined && failedMove.turn !== turn) {
    failedMove = undefined
  }

  /**
   * Sends a move, and tells the player if the server didn't take it. Each window keeps what the
   * player selected and stays open until the game itself moves on, so a failed move can be sent
   * again, from the window or from the message.
   */
  async function play(action: GameAction, actionId?: string) {
    if (isSending || isSettling) return

    // The same move as the one that failed keeps its id: if the server did take it and only the
    // answer was lost, it answers again instead of refusing a second move
    if (actionId === undefined && JSON.stringify(failedMove?.action) === JSON.stringify(action)) {
      actionId = failedMove?.actionId
    }
    const id: string = actionId ?? uuidV4()
    const sentDuring: string = turn
    const count: number = ++sendCount

    failedMove = undefined
    isSending = true
    timers.setTimeout(() => {
      if (isSending && count === sendCount) sendingText ??= "Sending your move…"
    }, 1500)

    const result: ActionResult = await ApiClient.sendAction(gameCode, action, {
      actionId: id,
      onRetry: () => (sendingText = "Trouble reaching the game. Trying again…"),
    })

    if (result.ok && isNewLook && action.type === "discard" && turn === sentDuring) {
      isSettling = true
      timers.setTimeout(() => {
        if (count === sendCount) isSettling = false
      }, SETTLING_MS)
    }
    isSending = false
    sendingText = undefined
    // Refused because the game moved on while the move was on its way, as after a double tap:
    // the new phase is already showing
    if (result.ok || turnOf($live) !== sentDuring) return

    failedMove = { action, actionId: id, turn: sentDuring, ...describeFailure(result.error) }
    // The window is where the player can fix the move or send it again
    isMinimized = false
  }

  // The new look asks the President to pick a player in a bar under the boards, not in a window
  $: isPicking =
    $gameData?.subStatus === "election_presidentChoosingChancellor" ||
    ($gameData?.subStatus === "presidentialPower_execution" && executedPlayer === undefined) ||
    (($gameData?.subStatus === "presidentialPower_investigateLoyalty" ||
      $gameData?.subStatus === "presidentialPower_callSpecialElection") &&
      $gameData.presidentialPower === undefined)

  /** The policies that somebody holds or looks at are in that bar too. */
  const CARD_PHASES: (GameSubStatus | undefined)[] = [
    "legislativeSession_presidentDiscardingPolicy",
    "legislativeSession_chancellorDiscardingPolicy",
    "legislativeSession_chancellorSeekingVeto",
    "presidentialPower_policyPeek",
  ]
  // So is the membership card, but the President looks at it in a window
  $: hasBar =
    isPicking ||
    CARD_PHASES.includes($gameData?.subStatus) ||
    ($gameData?.subStatus === "presidentialPower_investigateLoyalty" &&
      $gameData.players.self?.isPresident !== true)

  // A player who is executed is told so once. If they were Hitler, the game ends instead
  let isNoticeClosed: boolean = isExecutedNoticeClosed(gameCode)
  $: isToldOfExecution =
    !isNoticeClosed &&
    !hasGameEnded &&
    $gameData?.players.self?.isExecuted === true &&
    $gameData.players.self.role !== "hitler"

  function keepWatching() {
    closeExecutedNotice(gameCode)
    isNoticeClosed = true
  }

  $: nextPresident = $gameData?.players.all.find(
    (player) => player.id === $gameData?.specialElectionPlayer,
  )
  // Who the game waits for takes the place of the title, unless this player still has to play. The bar
  // says it too
  const offline: OfflineWatch = watchOffline()
  const reconnecting: Readable<readonly Player[]> = offline.away
  provideReconnecting(reconnecting)
  $: if (browser && isNewLook) offline.follow(playersToWaitFor($gameData))
  onDestroy(offline.stop)

  let reconnectWords: ReconnectingWords | undefined
  $: reconnectWords = reconnectingWords($reconnecting)
  $: title =
    pause?.text ??
    ($gameData?.subStatus === "presidentialPower_callSpecialElection" &&
    $gameData.presidentialPower !== undefined &&
    nextPresident !== undefined
      ? `The next President is ${nameInText(nextPresident.name)}`
      : minimizedText)

  /** The player is choosing again, so "Try again" would send what they no longer want. */
  function forgetFailedMove() {
    failedMove = undefined
  }
</script>

{#if isNewLook}
  <Decor
    {gameCode}
    gameData={$gameData}
    isNewLook
    let:askToLeave
    let:openInfo
    streamerModeEnabled={$page.data.streamerModeEnabled === true}
  >
    {#await import("$lib/design/screens/Table.svelte") then look}
      {#if $gameData !== undefined}
        <svelte:component
          this={look.default}
          bind:this={table}
          gameData={$gameData}
          playsFailures
          {flownPolicies}
          {hasBar}
          {isSending}
          {reactions}
          reconnecting={ownTurn === undefined ? reconnectWords : undefined}
          on:info={openInfo}
          on:leave={askToLeave}
          on:result={() => (isMinimized = false)}
          on:vote={({ detail }) => play({ type: "vote", ja: detail })}
          {title}
        >
          <svelte:fragment slot="bar">
            <ChooseChancellorView
              on:click={({ detail }) => play({ type: "nominate", chancellorId: detail })}
              on:info={openInfo}
              on:leave={askToLeave}
              open={$gameData?.subStatus === "election_presidentChoosingChancellor"}
              players={$gameData?.players}
              president={$gameData?.currentSession?.president()}
              sending={isSending}
              pickBar={look.PickBar}
            />

            <PresidentialPowerExecution
              {executedPlayer}
              pauseEndsAt={$gameData?.pendingTransition?.at}
              on:click={({ detail }) => play({ type: "usePower", targetId: detail })}
              on:info={openInfo}
              on:leave={askToLeave}
              open={$gameData?.subStatus === "presidentialPower_execution"}
              players={$gameData?.players}
              president={$gameData?.currentSession?.president()}
              presidentialPower={$gameData?.presidentialPower}
              sending={isSending}
              pickBar={look.PickBar}
            />

            <PresidentialPowerSpecialElection
              pauseEndsAt={$gameData?.pendingTransition?.at}
              on:click={({ detail }) => play({ type: "usePower", targetId: detail })}
              on:info={openInfo}
              on:leave={askToLeave}
              open={$gameData?.subStatus === "presidentialPower_callSpecialElection"}
              players={$gameData?.players}
              president={$gameData?.currentSession?.president()}
              presidentialPower={$gameData?.presidentialPower}
              selectedPlayer={$gameData?.specialElectionPlayer}
              sending={isSending}
              pickBar={look.PickBar}
            />

            <PresidentialPowerInvestigation
              pauseEndsAt={$gameData?.pendingTransition?.at}
              beingInvestigatedPlayerId={$gameData?.currentSession?.beingInvestigatedPlayerId}
              {enactedPolicyCount}
              {gameCode}
              gameStartedAt={$gameData?.startedAt}
              open={$gameData?.subStatus === "presidentialPower_investigateLoyalty"}
              players={$gameData?.players}
              president={$gameData?.currentSession?.president()}
              presidentialPower={$gameData?.presidentialPower}
              on:info={openInfo}
              on:leave={askToLeave}
              cardBar={look.CardBar}
              pickBar={look.PickBar}
            />

            <PresidentialPowerPolicyPeek
              pauseEndsAt={$gameData?.pendingTransition?.at}
              {enactedPolicyCount}
              {gameCode}
              gameStartedAt={$gameData?.startedAt}
              on:info={openInfo}
              on:leave={askToLeave}
              open={$gameData?.subStatus === "presidentialPower_policyPeek"}
              players={$gameData?.players}
              president={$gameData?.currentSession?.president()}
              presidentialPower={$gameData?.presidentialPower}
              cardBar={look.CardBar}
            />

            <PresidentPolicyChooseView
              currentSession={$gameData?.currentSession}
              on:click={({ detail }) => play({ type: "discard", policy: detail })}
              on:turn={forgetFailedMove}
              on:info={openInfo}
              on:leave={askToLeave}
              open={$gameData?.subStatus === "legislativeSession_presidentDiscardingPolicy"}
              players={$gameData?.players}
              sending={isSending || isSettling}
              cardBar={look.CardBar}
            />

            <ChancellorPolicyChooseView
              boardFascistPolicyCount={$gameData?.policies.board?.fascist}
              currentSession={$gameData?.currentSession}
              on:click={({ detail }) => play({ type: "discard", policy: detail })}
              on:turn={forgetFailedMove}
              on:veto={() => play({ type: "proposeVeto" })}
              on:info={openInfo}
              on:leave={askToLeave}
              open={$gameData?.subStatus === "legislativeSession_chancellorDiscardingPolicy"}
              players={$gameData?.players}
              sending={isSending || isSettling}
              cardBar={look.CardBar}
            />

            <PresidentReviewingVeto
              currentSession={$gameData?.currentSession}
              on:answer={({ detail: isAccepted }) =>
                play({ type: "answerVeto", accept: isAccepted })}
              on:info={openInfo}
              on:leave={askToLeave}
              open={$gameData?.subStatus === "legislativeSession_chancellorSeekingVeto"}
              players={$gameData?.players}
              sending={isSending}
              cardBar={look.CardBar}
            />
          </svelte:fragment>

          {#if !isMinimized}
            <GameEnding
              board={$gameData?.policies.board}
              endedAt={$gameData?.endedAt}
              {gameCode}
              gameKey={$gameData?.key}
              on:minimize={minimize}
              open={hasGameEnded}
              players={$gameData?.players}
              winningTeam={winningTeam($gameData)}
            />
          {/if}

          {#if isToldOfExecution}
            <svelte:component
              this={look.Executed}
              name={$gameData.players.self?.name ?? ""}
              on:close={keepWatching}
              on:leave={askToLeave}
            />
          {/if}

          <!-- Over the table: what happened to the player's own move, then in the game -->
          <div
            class="messages pointer-events-none absolute inset-x-4 top-32 md:top-6 z-max flex flex-col items-center gap-3"
          >
            {#if failedMove !== undefined}
              <div class="pointer-events-auto">
                <svelte:component
                  this={look.Message}
                  closeLabel="Dismiss"
                  icon="warning"
                  isAlert
                  on:close={() => (failedMove = undefined)}
                >
                  {failedMove.message}
                  <svelte:fragment slot="action">
                    {#if failedMove?.canRetry}
                      <button
                        class="btn small"
                        on:click={() => failedMove && play(failedMove.action, failedMove.actionId)}
                        type="button"
                      >
                        <span class="e">Try again</span>
                      </button>
                    {/if}
                  </svelte:fragment>
                </svelte:component>
              </div>
            {:else if sendingText !== undefined}
              <svelte:component this={look.Message} icon="spinner">{sendingText}</svelte:component>
            {/if}
            <!-- The title says what happened, unless a bar has its place. Players saw the card land on its
                 board. If nothing moves on their screen, the top policy after 3 failed governments needs a
                 message -->
            {#if $enacted !== undefined && !hasGameEnded}
              {#if $gameData.status === "election" && flownPolicies !== enactedPolicyCount}
                <svelte:component this={look.Message} policy={$enacted.policy}>
                  {$enacted.text}
                </svelte:component>
              {:else}
                <p class="sr-only" role="status">{$enacted.text}</p>
              {/if}
            {/if}
          </div>

          <!-- The boards in words, for screen readers and for the tests -->
          <p
            class="sr-only"
            data-phase={$gameData.subStatus ?? $gameData.status}
            data-rev={$gameData.rev}
          >
            {boardText($gameData.policies.board, $gameData.electionTracker)}
          </p>
        </svelte:component>
      {/if}
    {:catch}
      <LoadFailed />
    {/await}
  </Decor>
  <!-- OLD LOOK -->
{:else}
  <Decor
    {gameCode}
    gameData={$gameData}
    streamerModeEnabled={$page.data.streamerModeEnabled === true}
  >
    {#if $gameData?.players?.all}
      <Canvas>
        <GameplayScene
          disablePan={true}
          disableRotation={true}
          electionTracker={$gameData?.electionTracker}
          playerCount={$gameData?.players.all?.length ?? 0}
          policies={$gameData?.policies}
        />
      </Canvas>
    {/if}

    {#if !isMinimized}
      <ChooseChancellorView
        on:click={({ detail }) => play({ type: "nominate", chancellorId: detail })}
        on:minimize={minimize}
        open={$gameData?.subStatus === "election_presidentChoosingChancellor"}
        players={$gameData?.players}
        president={$gameData?.currentSession?.president()}
        sending={isSending}
      />

      <VoteView
        pauseEndsAt={$gameData?.pendingTransition?.at}
        currentSession={$gameData?.currentSession}
        on:minimize={minimize}
        on:vote={({ detail }) => play({ type: "vote", ja: detail })}
        open={$gameData?.subStatus === "election_voting" ||
          $gameData?.subStatus === "election_votingEnded"}
        players={$gameData?.players}
        sending={isSending}
        waiting={$gameData?.subStatus === "election_voting"}
      />

      <PresidentPolicyChooseView
        currentSession={$gameData?.currentSession}
        on:click={({ detail }) => play({ type: "discard", policy: detail })}
        on:turn={forgetFailedMove}
        on:minimize={minimize}
        open={$gameData?.subStatus === "legislativeSession_presidentDiscardingPolicy"}
        players={$gameData?.players}
        sending={isSending}
      />

      <ChancellorPolicyChooseView
        boardFascistPolicyCount={$gameData?.policies.board?.fascist}
        currentSession={$gameData?.currentSession}
        on:click={({ detail }) => play({ type: "discard", policy: detail })}
        on:turn={forgetFailedMove}
        on:veto={() => play({ type: "proposeVeto" })}
        on:minimize={minimize}
        open={$gameData?.subStatus === "legislativeSession_chancellorDiscardingPolicy"}
        players={$gameData?.players}
        sending={isSending}
      />

      <PresidentReviewingVeto
        currentSession={$gameData?.currentSession}
        on:answer={({ detail: isAccepted }) => play({ type: "answerVeto", accept: isAccepted })}
        on:minimize={minimize}
        open={$gameData?.subStatus === "legislativeSession_chancellorSeekingVeto"}
        players={$gameData?.players}
        sending={isSending}
      />

      <PresidentialPowerPolicyPeek
        pauseEndsAt={$gameData?.pendingTransition?.at}
        {enactedPolicyCount}
        {gameCode}
        gameStartedAt={$gameData?.startedAt}
        on:minimize={minimize}
        open={$gameData?.subStatus === "presidentialPower_policyPeek"}
        players={$gameData?.players}
        president={$gameData?.currentSession?.president()}
        presidentialPower={$gameData?.presidentialPower}
      />

      <PresidentialPowerInvestigation
        pauseEndsAt={$gameData?.pendingTransition?.at}
        beingInvestigatedPlayerId={$gameData?.currentSession?.beingInvestigatedPlayerId}
        {enactedPolicyCount}
        {gameCode}
        gameStartedAt={$gameData?.startedAt}
        on:minimize={minimize}
        open={$gameData?.subStatus === "presidentialPower_investigateLoyalty"}
        players={$gameData?.players}
        president={$gameData?.currentSession?.president()}
        presidentialPower={$gameData?.presidentialPower}
      />

      <PresidentialPowerSpecialElection
        pauseEndsAt={$gameData?.pendingTransition?.at}
        on:click={({ detail }) => play({ type: "usePower", targetId: detail })}
        on:minimize={minimize}
        open={$gameData?.subStatus === "presidentialPower_callSpecialElection"}
        players={$gameData?.players}
        president={$gameData?.currentSession?.president()}
        presidentialPower={$gameData?.presidentialPower}
        selectedPlayer={$gameData?.specialElectionPlayer}
        sending={isSending}
      />

      <PresidentialPowerExecution
        {executedPlayer}
        pauseEndsAt={$gameData?.pendingTransition?.at}
        on:click={({ detail }) => play({ type: "usePower", targetId: detail })}
        on:minimize={minimize}
        open={$gameData?.subStatus === "presidentialPower_execution"}
        players={$gameData?.players}
        president={$gameData?.currentSession?.president()}
        presidentialPower={$gameData?.presidentialPower}
        sending={isSending}
      />

      <!-- Opens even for a player who minimized an earlier window: the end is a new phase -->
      <GameEnding
        board={$gameData?.policies.board}
        endedAt={$gameData?.endedAt}
        {gameCode}
        gameKey={$gameData?.key}
        on:minimize={minimize}
        open={hasGameEnded}
        players={$gameData?.players}
        winningTeam={winningTeam($gameData)}
      />
    {:else if minimizedText !== undefined}
      <button
        class="absolute inset-x-6 bottom-36 md:bottom-6 flex md:justify-center items-center gap-4 px-4 py-2 shadow-frame rounded-lg animate-pulse-slow {ownTurn ===
        undefined
          ? 'bg-[#141414]'
          : isFascist
          ? 'bg-red-fascist font-bold'
          : 'bg-blue-liberal font-bold'}"
        class:border-2={isImportant}
        class:border-white={ownTurn !== undefined}
        class:border-red-fascist={isImportant && ownTurn === undefined && isFascist}
        class:border-blue-liberal={isImportant && ownTurn === undefined && !isFascist}
        on:click={() => (isMinimized = false)}
      >
        <Icon icon="fa:window-restore" />
        {minimizedText}
      </button>
    {/if}

    <WaitingForReconnect players={playersToWaitFor($gameData)} />

    <!-- The board above is a picture: the same for screen readers, and for the tests -->
    {#if $gameData !== undefined}
      <p
        class="sr-only"
        data-phase={$gameData.subStatus ?? $gameData.status}
        data-rev={$gameData.rev}
      >
        {boardText($gameData.policies.board, $gameData.electionTracker)}
      </p>
    {/if}

    <!-- Over the windows: what happened to the player's own move, then in the game -->
    <div
      class="pointer-events-none absolute inset-x-6 top-36 md:top-20 z-max flex flex-col items-center gap-3"
    >
      {#if failedMove !== undefined}
        <div
          class="pointer-events-auto flex flex-wrap justify-center items-center gap-x-4 gap-y-2 px-4 py-2 shadow-frame bg-[#141414] border-2 border-[#B71C1C] rounded-lg"
          role="alert"
        >
          <span class="flex items-center gap-3">
            <Icon class="text-xl shrink-0" icon="fa:warning" />
            {failedMove.message}
          </span>
          <span class="flex items-center gap-4">
            {#if failedMove.canRetry}
              <PlayfulButton
                on:click={() => failedMove && play(failedMove.action, failedMove.actionId)}
                size="extra-small"
              >
                Try again
              </PlayfulButton>
            {/if}
            <button class="p-1" on:click={() => (failedMove = undefined)} title="Dismiss">
              <Icon icon="fa:times" />
            </button>
          </span>
        </div>
      {:else if sendingText !== undefined}
        <div
          class="flex items-center gap-3 px-4 py-2 shadow-frame bg-[#141414] border-2 border-sh-yellow-500 rounded-lg"
          role="status"
        >
          <Icon class="text-xl animate-[rotator_1.4s_step-end_infinite]" icon="fa:spinner" />
          <span>{sendingText}</span>
        </div>
      {/if}
      <!-- Below that message on a phone, where the player's choices are lower. On a large screen above
           it, clear of the window's titles -->
      <div class="md:absolute md:bottom-full md:pb-3">
        {#if pause !== undefined}
          <MomentBanner moment={pause} until={$gameData?.pendingTransition?.at} />
        {:else if $enacted !== undefined && !hasGameEnded}
          <MomentBanner moment={$enacted} />
        {/if}
      </div>
    </div>
  </Decor>
  <!-- END OF OLD LOOK -->
{/if}
