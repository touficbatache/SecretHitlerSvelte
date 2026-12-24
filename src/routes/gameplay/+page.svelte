<script lang="ts">
  import Icon from "@iconify/svelte"
  import { Canvas } from "@threlte/core"
  import { getContext } from "svelte"
  import type { Readable } from "svelte/store"
  import { v4 as uuidV4 } from "uuid"

  import { page } from "$app/stores"
  import * as ApiClient from "$lib/api_client"
  import ChancellorPolicyChooseView from "$lib/components/ChancellorPolicyChooseView.svelte"
  import ChooseChancellorView from "$lib/components/ChooseChancellorView.svelte"
  import Decor from "$lib/components/Decor.svelte"
  import GameEnding from "$lib/components/GameEnding.svelte"
  import GameplayScene from "$lib/components/GameplayScene.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PresidentialPowerExecution from "$lib/components/PresidentialPowerExecution.svelte"
  import PresidentialPowerInvestigation from "$lib/components/PresidentialPowerInvestigation.svelte"
  import PresidentialPowerPolicyPeek from "$lib/components/PresidentialPowerPolicyPeek.svelte"
  import PresidentialPowerSpecialElection from "$lib/components/PresidentialPowerSpecialElection.svelte"
  import PresidentPolicyChooseView from "$lib/components/PresidentPolicyChooseView.svelte"
  import PresidentReviewingVeto from "$lib/components/PresidentReviewingVeto.svelte"
  import VoteView from "$lib/components/VoteView.svelte"
  import WaitingForReconnect from "$lib/components/WaitingForReconnect.svelte"
  import { type ActionResult, describeFailure, type GameAction } from "$lib/game_action"
  import type { GameData } from "$lib/game_data"
  import { type EndingWatch, NOTHING_SEEN, watchEnding } from "$lib/game_ending"
  import type { PlayerMembership } from "$lib/player"
  import { createTimers, type Timers } from "$lib/timers"
  import { ownTurnText, playersToWaitFor } from "$lib/turn"

  const timers: Timers = createTimers()

  const gameCode: string = $page.data.gameCode
  const gameData: Readable<GameData | undefined> = getContext("gameData") as Readable<
    GameData | undefined
  >

  const timers: Timers = createTimers()

  let isMinimized: boolean = false
  let minimizedSubStatus: string | undefined

  let endingWatch: EndingWatch = NOTHING_SEEN
  let isEndingOpen: boolean = false

  let importantGameStatuses: string[] = [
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
  $: enactedPolicyCount =
    ($gameData?.policies.board?.liberal ?? 0) + ($gameData?.policies.board?.fascist ?? 0)

  // The last policy and the end of the game arrive together: see watchEnding
  $: if ($gameData !== undefined) followEnding(hasGameEnded, enactedPolicyCount)

  $: ownTurn = ownTurnText($gameData)
  $: isFascist = $gameData?.players.self.membership === "fascist"
  $: isImportant =
    ownTurn !== undefined || importantGameStatuses.includes($gameData?.subStatus ?? "")
  $: minimizedText = ownTurn ?? statusText($gameData?.subStatus)

  function minimize() {
    minimizedSubStatus = $gameData?.subStatus
    isMinimized = true
  }

  function followEnding(hasEnded: boolean, enactedPolicies: number) {
    const wasDecided: boolean = endingWatch.pauseMs !== undefined
    endingWatch = watchEnding(endingWatch, { hasEnded, enactedPolicies })

    if (endingWatch.pauseMs === undefined) {
      isEndingOpen = false
    } else if (!wasDecided) {
      if (endingWatch.pauseMs === 0) {
        isEndingOpen = true
      } else {
        // The board stays in view, with the last policy on it
        timers.setTimeout(
          () => (isEndingOpen = endingWatch.pauseMs !== undefined),
          endingWatch.pauseMs,
        )
      }
    }
  }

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
  let sendCount: number = 0
  // Shown when the answer is slow to come
  let sendingText: string | undefined
  let failedMove: FailedMove | undefined

  // What the game is asking of this player: it changes as soon as a move of theirs shows in the
  // game, or the game moves on without it
  $: turn = [
    $gameData?.subStatus,
    $gameData?.presidentialPower,
    $gameData?.pendingTransition?.at,
    $gameData?.players.self?.vote(),
    $gameData?.currentSession?.isVetoRefused,
  ].join("|")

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
    if (isSending) return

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

    isSending = false
    sendingText = undefined
    // Refused because the game moved on while the move was on its way, as after a double tap:
    // the new phase is already showing
    if (result.ok || turn !== sentDuring) return

    failedMove = { action, actionId: id, turn: sentDuring, ...describeFailure(result.error) }
    // The window is where the player can fix the move or send it again
    isMinimized = false
  }

  function getGameWinningTeam(hasGameEnded: boolean): PlayerMembership | undefined {
    if (!hasGameEnded || $gameData?.subStatus === undefined) return

    return $gameData.subStatus.split("gameEnded_")[1] as PlayerMembership
  }

  function statusText(subStatus: string | undefined): string | undefined {
    switch (subStatus) {
      case "election_presidentChoosingChancellor":
        return "The President is choosing their Chancellor"
      case "election_voting":
        return "A vote is taking place"
      case "election_votingEnded":
        return "Voting has ended"
      case "legislativeSession_presidentDiscardingPolicy":
        return "The President is discarding a policy"
      case "legislativeSession_chancellorDiscardingPolicy":
        return "The Chancellor is discarding a policy"
      case "legislativeSession_chancellorSeekingVeto":
        return "The Chancellor is seeking a Veto"
      case "presidentialPower_policyPeek":
        return "The President is peeking at the policies"
      case "presidentialPower_investigateLoyalty":
        return "The President is investigating a player"
      case "presidentialPower_callSpecialElection":
        return "The President's calling for a special election"
      case "presidentialPower_execution":
        return "The President is executing a player"
    }
  }
</script>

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
        policies={{
          ...$gameData?.policies,
          drawPile: Array($gameData?.policies.drawPileCount()),
        }}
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
      on:minimize={minimize}
      open={$gameData?.subStatus === "legislativeSession_presidentDiscardingPolicy"}
      players={$gameData?.players}
      sending={isSending}
    />

    <ChancellorPolicyChooseView
      boardFascistPolicyCount={$gameData?.policies.board?.fascist}
      currentSession={$gameData?.currentSession}
      on:click={({ detail }) => play({ type: "discard", policy: detail })}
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
      pauseEndsAt={$gameData?.pendingTransition?.at}
      on:click={({ detail }) => play({ type: "usePower", targetId: detail })}
      on:minimize={minimize}
      open={$gameData?.subStatus === "presidentialPower_execution"}
      players={$gameData?.players}
      president={$gameData?.currentSession?.president()}
      presidentialPower={$gameData?.presidentialPower}
      sending={isSending}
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

  <!-- Outside the minimizable windows: everyone must see how the game ended -->
  <GameEnding
    open={isEndingOpen}
    players={$gameData?.players}
    winningTeam={getGameWinningTeam(hasGameEnded)}
  />

  <WaitingForReconnect players={playersToWaitFor($gameData)} />

  <!-- Over the windows: what happened to the player's own move -->
  {#if failedMove !== undefined}
    <div
      class="pointer-events-none absolute inset-x-6 top-36 md:top-20 z-max flex justify-center"
      role="alert"
    >
      <div
        class="pointer-events-auto flex flex-wrap justify-center items-center gap-x-4 gap-y-2 px-4 py-2 shadow-frame bg-[#141414] border-2 border-[#B71C1C] rounded-lg"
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
    </div>
  {:else if sendingText !== undefined}
    <div
      class="pointer-events-none absolute inset-x-6 top-36 md:top-20 z-max flex justify-center"
      role="status"
    >
      <div
        class="flex items-center gap-3 px-4 py-2 shadow-frame bg-[#141414] border-2 border-sh-yellow-500 rounded-lg"
      >
        <Icon class="text-xl animate-[rotator_1.4s_step-end_infinite]" icon="fa:spinner" />
        <span>{sendingText}</span>
      </div>
    </div>
  {/if}
</Decor>
