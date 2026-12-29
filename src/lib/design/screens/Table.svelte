<script context="module" lang="ts">
  // One dynamic import brings the screen and everything the page's own components show during the
  // game. A window downloaded only when its phase starts would be missing if the network is down
  // at that moment, and the whole table would wait for a player who sees nothing to press
  export { default as CardBar } from "$lib/design/CardBar.svelte"
  export { default as Message } from "$lib/design/Message.svelte"
  export { default as PickBar } from "$lib/design/PickBar.svelte"
  export { default as Ending } from "$lib/design/screens/Ending.svelte"
  export { default as Executed } from "$lib/design/screens/Executed.svelte"
  export { default as GameInfo } from "$lib/design/screens/GameInfo.svelte"
  export { default as Membership } from "$lib/design/screens/Membership.svelte"
  export { default as Reading } from "$lib/design/screens/Reading.svelte"
</script>

<script lang="ts">
  /**
   * The game table: the players, what happens now, the boards, and at the bottom what belongs to the
   * player who looks. On a computer, the boards are on the left and the rest in a panel on the right.
   *
   * The slot "bar" takes the place of the players and of the bottom strip while the President picks
   * a player, or while the government holds policies: the two piles are there then, also on a phone.
   * During an election, the table shows its own bar there (see ElectionBar.svelte).
   * The default slot is for what lies over the table.
   */
  import {
    afterUpdate,
    beforeUpdate,
    createEventDispatcher,
    type EventDispatcher,
    onMount,
    tick,
  } from "svelte"

  import { ballotFace } from "$lib/ballots"
  import CountDown from "$lib/components/CountDown.svelte"
  import membershipFascist from "$lib/design/art/membership-fascist.svg"
  import membershipLiberal from "$lib/design/art/membership-liberal.svg"
  import policyFascist from "$lib/design/art/policy-fascist.svg"
  import policyLiberal from "$lib/design/art/policy-liberal.svg"
  import Board from "$lib/design/Board.svelte"
  import { knownCharacter } from "$lib/design/candidates"
  import Card from "$lib/design/Card.svelte"
  import { type Failure, isFailurePause } from "$lib/design/card_moves"
  import type { Character } from "$lib/design/characters"
  import { isStill, STEP_MS, wait } from "$lib/design/easing"
  import ElectionBar from "$lib/design/ElectionBar.svelte"
  import { glide, type Places, remember } from "$lib/design/glide"
  import Icon from "$lib/design/Icon.svelte"
  import { teamName } from "$lib/design/move_words"
  import { enactTopPolicy } from "$lib/design/moves"
  import Pile from "$lib/design/Pile.svelte"
  import ReactButton from "$lib/design/ReactButton.svelte"
  import Reaction from "$lib/design/Reaction.svelte"
  import type { ReconnectingWords } from "$lib/design/reconnecting"
  import RoleCard from "$lib/design/RoleCard.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"
  import Seat, { PLATES } from "$lib/design/Seat.svelte"
  import Tracker, { TOKEN_MS } from "$lib/design/Tracker.svelte"
  import TurningCard from "$lib/design/TurningCard.svelte"
  import type { GameData, Policy } from "$lib/game_data"
  import { winningTeam } from "$lib/game_ending"
  import type { Player } from "$lib/player"
  import {
    betweenBoards,
    NO_REACTIONS,
    type ReactionName,
    type Reactions,
    type ShownReaction,
  } from "$lib/reactions"
  import { teamPanelPlayers } from "$lib/teams"

  export let gameData: GameData
  /** What happens now, in the words of the page. */
  export let title: string | undefined = undefined
  /** Who the game waits for, in place of the title. */
  export let reconnecting: ReconnectingWords | undefined = undefined
  /** The slot "bar" is shown: the President picks a player, or the government holds policies. */
  export let hasBar: boolean = false
  /** How many policies there were once the last one flew to its board, unless none did. */
  export let flownPolicies: number | undefined = undefined
  /** The page calls `failGovernment` after a government that failed: the token waits for it. */
  export let playsFailures: boolean = false
  /** The vote is on its way. */
  export let isSending: boolean = false
  export let watching: boolean = false
  export let reactions: Reactions = NO_REACTIONS
  /** The name of the button to leave, if it isn't the usual one. */
  export let leaveLabel: string | undefined = undefined

  const dispatch: EventDispatcher<{ info: null; leave: null; result: null; vote: boolean }> =
    createEventDispatcher<{ info: null; leave: null; result: null; vote: boolean }>()

  // The cards that have to be read come with the table too: without its picture, a card is blank
  onMount(() => {
    for (const picture of [policyFascist, policyLiberal, membershipFascist, membershipLiberal]) {
      new Image().src = picture
    }
  })

  // Known from the start, not from the first "resize": the cards are dealt from where the pile is by then
  let innerWidth: number = window.innerWidth
  let innerHeight: number = window.innerHeight
  $: isWide = innerWidth >= 900 && innerWidth > innerHeight

  $: players = gameData.players
  $: self = players.self
  $: team = self === undefined ? undefined : self.membership
  $: colour = team === undefined ? "" : team === "liberal" ? "blue" : "red"
  $: ownCharacter = self?.assetReference as Character | undefined
  // On a phone your own card is just below. The panel has room for everybody
  $: seated = isWide ? players.all : players.others

  $: isCrowded = seated.length > (isWide ? 6 : 5)

  // On a phone, the styles give the seals their size: with two rows it depends on the room there is
  $: seatSize = isWide ? (isCrowded ? 50 : 62) : "var(--coin)"
  let titleHeight: number | undefined

  $: liberals = teamPanelPlayers(gameData.pictures, "liberal").length
  $: fascists = teamPanelPlayers(gameData.pictures, "fascist").length

  $: liberalPolicies = gameData.policies.board?.liberal ?? 0
  $: fascistPolicies = gameData.policies.board?.fascist ?? 0
  /** The game is over, and the player came back to the boards: no role is secret any more. */
  $: winner = winningTeam(gameData)
  $: leaveTitle =
    leaveLabel ??
    (watching ? "Stop watching" : gameData.status === "gameEnded" ? "Leave" : "Leave for now")
  $: isHitlerDangerous = fascistPolicies >= 3 && gameData.status !== "gameEnded"
  $: fails = Math.min(3, Math.max(0, gameData.electionTracker)) as 0 | 1 | 2 | 3

  // ---- A government that failed ----

  let table: HTMLElement | undefined
  /** Everything else gets darker: only the tracker is lit, or the boards too. */
  let light: "tracker" | "boards" | undefined
  /** Where the token has been moved to, before the game's next step says it too. */
  let moved: 0 | 1 | 2 | 3 | undefined
  let topPolicy: Policy | undefined
  let topCard: HTMLElement | undefined

  $: step = `${gameData.rev}|${gameData.subStatus}`
  // Even if something went wrong halfway: the table never stays dark
  $: step, (moved = light = topPolicy = undefined)
  $: isWaiting = playsFailures && isFailurePause(gameData)
  $: shownFails = moved ?? ((isWaiting ? Math.max(0, fails - 1) : fails) as 0 | 1 | 2 | 3)

  /**
   * Once the result has been read: the rest gets darker and the token moves on. After the third one,
   * the top policy goes to its board and the token goes back. Answers whether it was played.
   */
  export async function failGovernment(failure: Failure): Promise<boolean> {
    if (isStill() || table === undefined) return false
    light = "tracker"
    await wait(STEP_MS)
    moved = fails
    await wait(TOKEN_MS)
    if (failure.topPolicy !== undefined) {
      light = "boards"
      topPolicy = failure.topPolicy
      await tick()
      const board: HTMLElement | null = table.querySelector(`[data-board="${topPolicy}"]`)
      if (topCard !== undefined && board !== null) {
        await enactTopPolicy(topCard, topOfPile(table), board, topPolicy)
      }
      moved = 0
      await wait(TOKEN_MS / 2)
    }
    light = undefined
    await wait(STEP_MS)
    topPolicy = undefined
    return true
  }

  /** A phone doesn't show the pile then: the card comes from the end of the tracker, which says it. */
  function topOfPile(table: HTMLElement): DOMRect {
    const pile: HTMLElement | null = table.querySelector('[data-pile="Draw"]')
    if (pile !== null) return pile.getBoundingClientRect()
    const track: DOMRect = (table.querySelector(".tracker") as HTMLElement).getBoundingClientRect()
    const width: number = track.height * 0.5
    return new DOMRect(track.right - width * 3, track.top + 2, width, width * 1.4)
  }

  // ---- From one step to the next ----

  let places: Places | undefined
  let seenStage: string | undefined
  $: stage = [gameData.subStatus, gameData.presidentialPower, showsBar, isWide].join("|")
  beforeUpdate(() => {
    if (table !== undefined && stage !== seenStage) places ??= remember(table)
  })
  afterUpdate(() => {
    seenStage = stage
    if (table !== undefined && places !== undefined) glide(table, places)
    places = undefined
  })

  // Only a card played while the board is on screen drops onto it
  let previous: { liberal: number; fascist: number } | undefined
  let news: "liberal" | "fascist" | undefined
  $: followPolicies(liberalPolicies, fascistPolicies)

  function followPolicies(liberal: number, fascist: number) {
    if (previous !== undefined) {
      if (liberal === previous.liberal + 1) news = "liberal"
      else if (fascist === previous.fascist + 1) news = "fascist"
    }
    previous = { liberal, fascist }
  }

  $: hasPiles =
    hasBar &&
    (gameData.status === "legislativeSession" ||
      gameData.subStatus === "presidentialPower_policyPeek")
  $: isLanded = flownPolicies === liberalPolicies + fascistPolicies

  // Nobody votes any more in an old game
  $: isElection =
    gameData.place === "live" &&
    (gameData.subStatus === "election_voting" || gameData.subStatus === "election_votingEnded")
  /** The bar takes the place of the players and of the bottom strip. */
  $: showsBar = hasBar || isElection

  $: ({ shown, isOnline } = reactions)
  // Everything is said once the game is over
  let said: readonly ShownReaction[]
  $: said = gameData.place === "live" && gameData.status !== "gameEnded" ? $shown : []
  $: ownReaction = said.find(({ playerId }) => playerId === self?.id)
  $: othersReactions = said.filter(({ playerId }) => playerId !== self?.id)
  $: reactionOf = new Map(othersReactions.map((reaction) => [reaction.playerId, reaction]))
  // The players aren't on the screen, except in the election's bar
  $: isBetween = showsBar && !isElection
  $: between = isBetween ? betweenBoards(othersReactions) : []

  function react({ detail }: CustomEvent<ReactionName>) {
    reactions.send(detail)
  }

  /** The line between the two boards: the space around them depends on the room there is. */
  function putBetweenBoards(lanes: HTMLElement): { destroy: () => void } {
    const stack: HTMLElement = lanes.parentElement as HTMLElement
    function put() {
      const [first, second] = [...stack.querySelectorAll<HTMLElement>(":scope > .open")]
      lanes.style.top = `${(first.offsetTop + first.offsetHeight + second.offsetTop) / 2}px`
    }
    const observer: ResizeObserver = new ResizeObserver(put)
    observer.observe(stack)
    put()
    return { destroy: () => observer.disconnect() }
  }

  $: eligibleIds = players.eligibleForChancellor().map((player) => player.id)
  // On a phone you have no seat, so your label is on your role card
  $: ownPlate =
    isWide || self === undefined || winner !== undefined ? undefined : plateOf(self, eligibleIds)

  function plateOf(
    player: Player,
    eligibleIds: readonly string[],
  ): "President" | "Chancellor" | "Last term" | undefined {
    if (player.isPresident) return "President"
    if (player.isChancellor) return "Chancellor"
    // The same players as in the bar to pick a Chancellor: with 5 players alive or less, the last
    // President isn't one of them
    if (!player.isExecuted && !eligibleIds.includes(player.id)) return "Last term"
    return undefined
  }

  function characterOf(player: Player): Character | undefined {
    if (winner !== undefined) return player.assetReference as Character | undefined
    return player.self ? ownCharacter : knownCharacter(player, players)
  }

  function colourOf(character: Character | undefined): "cream" | "blue" | "red" {
    if (character === undefined) return "cream"
    return character.startsWith("liberal") ? "blue" : "red"
  }
</script>

<svelte:window bind:innerHeight bind:innerWidth />

<Screen>
  <main
    bind:this={table}
    class="table"
    class:crowd={isCrowded}
    class:picks={showsBar}
    class:piles={hasPiles}
    class:wide={isWide}
    class:dark={light !== undefined}
    class:lit-boards={light === "boards"}
    class:warn={isHitlerDangerous}
    style:--line={titleHeight === undefined ? undefined : `${titleHeight}px`}
  >
    {#if !showsBar}
      <section aria-label="Players" class="top" class:panel={isWide}>
        <ul class="players">
          {#each seated as player (player.id)}
            <li>
              <Seat
                ballot={ballotFace(player.vote())}
                character={characterOf(player)}
                colour={colourOf(characterOf(player))}
                isExecuted={player.isExecuted}
                isReconnecting={!player.isConnected}
                isSelf={player.self}
                name={player.name}
                isNameFirst={!isWide}
                plate={winner === undefined ? plateOf(player, eligibleIds) : undefined}
                reaction={reactionOf.get(player.id)}
                size={seatSize}
              />
            </li>
          {/each}
        </ul>
        <h1 bind:clientHeight={titleHeight} class="title e ts" role="status">
          {#if reconnecting !== undefined}<Icon name="spinner" size={21} />{/if}
          <span
            >{reconnecting !== undefined ? reconnecting.who + reconnecting.rest : title ?? ""}</span
          >
          {#if gameData.pendingTransition !== undefined}
            <CountDown
              classContainer="count"
              classNumber="number"
              isStill
              until={gameData.pendingTransition.at}
            />
          {/if}
        </h1>
      </section>
    {/if}

    <section aria-label="Boards" class="boards">
      <div class="stack" class:warn={isHitlerDangerous}>
        <Board {isLanded} isNew={news === "liberal"} policies={liberalPolicies} team="liberal" />
        <Board
          {isLanded}
          isNew={news === "fascist"}
          players={players.all.length}
          policies={fascistPolicies}
          team="fascist"
        />
        <div class="mid" data-glide>
          <div class="track"><Tracker fails={shownFails} /></div>
          {#if isWide}
            <Pile count={gameData.policies.drawPileCount} name="Draw" width="var(--pile)" />
            <Pile count={gameData.policies.discardPileCount} name="Discard" width="var(--pile)" />
          {/if}
        </div>
        {#if isHitlerDangerous}
          <p class="alert" data-glide role="alert">
            <span>Fascists win if Hitler is elected Chancellor</span>
          </p>
        {/if}
        {#if !isWide}
          <div
            class="teams"
            class:between={hasPiles}
            class:beside={hasPiles && gameData.canReact !== undefined}
          >
            {#if hasPiles}
              <Pile count={gameData.policies.drawPileCount} name="Draw" width="var(--pile)" />
            {/if}
            <span class="tag blue" data-glide>{liberals} liberals</span>
            <span class="tag red" data-glide>{fascists} fascists</span>
            {#if hasPiles}
              <Pile count={gameData.policies.discardPileCount} name="Discard" width="var(--pile)" />
            {/if}
          </div>
        {/if}
        {#if topPolicy !== undefined}
          <div class="top-policy">
            <TurningCard bind:element={topCard} kind="policy-{topPolicy}" width="var(--C)" />
          </div>
        {/if}
        {#if between.length > 0}
          <div class="lanes" use:putBetweenBoards>
            {#each between as reaction (reaction.id)}
              <span class={reaction.lane}>
                <Reaction
                  place="boards"
                  {reaction}
                  who={players.all.find(({ id }) => id === reaction.playerId)?.name}
                />
              </span>
            {/each}
          </div>
        {/if}
      </div>
    </section>

    {#if !isWide && gameData.canReact !== undefined}
      <div class="reacts edge" data-glide>
        <ReactButton
          allowed={gameData.canReact}
          {colour}
          isOnline={$isOnline}
          on:react={react}
          own={ownReaction}
        />
      </div>
    {/if}

    <!-- Always there, so that what it holds keeps what it knows from one step to the next -->
    <div class="bar {showsBar && isWide ? `panel ${colour}` : ''}" class:on={showsBar}>
      {#if isElection}
        <ElectionBar
          {gameData}
          {isSending}
          on:info
          on:leave
          on:vote
          reactions={reactionOf}
          {reconnecting}
          {watching}
        />
      {/if}
      <slot name="bar" />
    </div>

    {#if !showsBar || isWide}
      <section
        aria-label="Your cards"
        class="own {showsBar ? 'foot' : isWide ? 'panel' : 'strip'} {colour}"
        class:dotted={!isWide && team === undefined}
      >
        <div class="keys">
          {#if isWide && gameData.canReact !== undefined}
            <div class="reacts">
              <ReactButton
                allowed={gameData.canReact}
                {colour}
                isOnline={$isOnline}
                on:react={react}
                own={ownReaction}
              />
            </div>
          {/if}
          <button
            aria-label="Game info"
            class="stamp {colour}"
            on:click={() => dispatch("info")}
            title="Game info"
            type="button"
          >
            <Icon name="info" />
          </button>
          <button
            aria-label={leaveTitle}
            class="stamp {colour}"
            on:click={() => dispatch("leave")}
            title={leaveTitle}
            type="button"
          >
            <Icon name="leave" />
          </button>
        </div>
        {#if isWide}
          <p class="teams">
            <span class="tag blue">{liberals} liberals</span>
            <span class="tag red">{fascists} fascists</span>
          </p>
        {/if}
        {#if watching && winner === undefined}
          <p class="watching"><Icon name="watch" />Watching</p>
        {:else}
          {#if !watching}<i aria-hidden="true" class="pillar" />{/if}
          {#if ownCharacter !== undefined}
            <div class="role" data-glide>
              <RoleCard character={ownCharacter} isExecuted={self?.isExecuted} width="var(--role)">
                {#if ownPlate !== undefined}
                  <span class="tag own-plate {PLATES[ownPlate]}">{ownPlate.toUpperCase()}</span>
                {/if}
              </RoleCard>
            </div>
          {/if}
          {#if winner !== undefined}
            <div class="over">
              <p class="ts">{teamName(winner)} won the game</p>
              <button class="btn again" on:click={() => dispatch("result")} type="button">
                <span class="e">See the result</span>
              </button>
            </div>
          {:else if self?.isExecuted !== true && !showsBar}
            <div class="votes">
              <Card kind="ballot-back" width="var(--ballot)" />
              <Card kind="ballot-back" width="var(--ballot)" />
            </div>
          {/if}
        {/if}
      </section>
    {/if}

    <slot />
  </main>
</Screen>

<style>
  /* --k: 1px on a normal phone, a little less when the window is low */
  .table {
    --k: clamp(0.8px, 1px - (740px - 100vh) * 0.0016, 1px);
    --high: max(480px, 100vh);
    position: relative;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    height: 100vh;
    min-height: 480px;
    overflow: hidden;
  }
  @supports (height: 100dvh) {
    .table {
      --k: clamp(0.8px, 1px - (740px - 100dvh) * 0.0016, 1px);
      --high: max(480px, 100dvh);
      height: 100dvh;
    }
  }
  .table p,
  .table ul,
  .table h1 {
    margin: 0;
    padding: 0;
    font-weight: inherit;
    list-style: none;
  }

  /* ---------- the players and what happens now ---------- */
  .top {
    box-sizing: border-box;
  }
  .players {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
  }
  .players > li {
    flex: 0 0 20%;
    display: flex;
    justify-content: center;
    min-width: 0;
  }
  .title {
    display: flex;
    box-sizing: border-box;
    color: var(--amber);
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 26px;
    font-size: min(22px, 5vw);
    text-align: center;
    text-wrap: balance;
  }
  .table .title {
    padding: 0 8px;
  }
  .title :global(.count) {
    position: relative;
    flex: none;
    width: 16px;
    height: 26px;
  }
  .title :global(.number) {
    position: absolute;
    inset: 0;
    color: var(--amber);
    font-size: 24px;
    line-height: 26px;
  }

  /* ---------- the boards: as large as the room that is left ---------- */
  .boards {
    flex: 1;
    width: 100%;
    min-height: 0;
    container-type: size;
  }
  /* --share: the height of the pieces for a width of 1. --rest: gaps and team counts */
  .stack {
    --share: 0.911;
    --rest: 56px;
    --board: min(94vw, 340px);
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    height: 100%;
  }
  .stack.warn {
    --share: 1.01;
    --rest: 54px;
  }
  .picks > .boards {
    margin-top: env(safe-area-inset-top, 0px);
  }
  .piles .stack {
    --pile: 27px;
    --rest: 78px;
  }
  @supports (width: 1cqh) {
    .stack {
      --board: min(100cqw - 16px, 620px, (100cqh - var(--rest)) / var(--share));
    }
  }
  .stack > :global(*) {
    flex: none;
  }
  .stack > :global(.open) {
    width: var(--board);
  }
  .mid {
    width: calc(var(--board) * 0.98);
  }
  .table .alert {
    width: calc(var(--board) * 0.93);
  }
  .alert > span {
    white-space: nowrap;
    font-size: calc(11.9 * var(--u));
    letter-spacing: 0.02em;
  }
  .teams {
    display: flex;
    gap: 8px;
  }
  /* the two piles at its ends, each with its words on the inside */
  .teams.between {
    box-sizing: border-box;
    align-items: center;
    justify-content: center;
    width: 100%;
    max-width: 480px;
    padding: 0 14px;
  }
  .between > :global([role="img"]) {
    flex-direction: row;
    white-space: nowrap;
    font-size: 12.5px;
  }
  .between > :global([role="img"]:first-child) {
    margin-right: auto;
  }
  .between > :global([role="img"]:last-child) {
    flex-direction: row-reverse;
    margin-left: auto;
  }

  /* ---------- a government that failed ---------- */
  .top,
  .bar,
  .own,
  .reacts.edge,
  .alert,
  .teams,
  .stack > :global(.open),
  .mid > :global(*) {
    transition: opacity 0.2s;
  }
  .dark > :is(.top, .bar, .own, .reacts),
  .dark .stack > :is(.alert, .teams),
  .dark:not(.lit-boards) .stack > :global(.open),
  .dark:not(.lit-boards) .mid > :global(:not(.track)) {
    opacity: 0.25;
  }
  /* The policy from the top of the pile, where it is read: over the boards */
  .top-policy {
    --C: calc(var(--board) * 0.24);
    position: absolute;
    z-index: 6;
    left: calc(50% - var(--C) / 2);
    top: calc(50% - var(--C) * 0.9);
  }
  .top-policy > :global(.turning) {
    visibility: hidden;
  }

  /* ---------- reactions ---------- */
  /* Between the boards, centred on the line between them: they only cover the borders */
  .stack {
    position: relative;
  }
  .lanes {
    --scale: min(1px, 100vw / 390);
    --drawing: calc(58 * var(--scale));
    --words: calc(14 * var(--scale));
    --aside: calc(126 * var(--scale));
    position: absolute;
    left: 50%;
    width: 0;
    height: 0;
  }
  .wide .lanes {
    --drawing: 70px;
    --words: 16px;
    --aside: calc(var(--board) * 0.33);
  }
  .lanes > span {
    position: absolute;
    display: flex;
    align-items: center;
    height: 0;
  }
  .lanes > .left {
    left: calc(-1 * var(--aside));
  }
  .lanes > .right {
    left: var(--aside);
  }
  /* The button is on the top edge of the bottom panel. Where the gaps are smaller, it goes down with
     them, so that it doesn't cover the tracker */
  .edge {
    --low: calc((20px - var(--gap, 20px)) * 0.75);
    --react-right: 12px;
    --react-bottom: calc(-9px - var(--low));
    --mine-right: 56px;
    --mine-bottom: calc(42px - var(--low));
    --picks-right: 9px;
    --picks-bottom: calc(45px - var(--low));
    --picks-width: min(100vw - 18px, 402px);
    position: relative;
    z-index: 5;
    flex: none;
    width: 100%;
    height: 0;
  }
  .keys > .reacts {
    --mine-right: 23px;
    --mine-bottom: 88px;
    --picks-right: -121px;
    --picks-bottom: 80px;
    --picks-width: min(var(--side) - 30px, 402px);
    position: relative;
    width: 46px;
    height: 46px;
  }
  .wide .players {
    --largest: 70px;
    --words: 16px;
  }
  .crowd.wide .players {
    --largest: 53px;
    --words: 13px;
  }
  /* A reaction starts 8px above the coin, and ends before the next row, or before the status. 35px:
     what the name and the words take */
  .table:not(.wide) .players {
    --height: min(
      103px,
      var(--coin) + 49px - var(--squeeze) * 0.4118,
      var(--coin) + 37px + var(--gap)
    );
    --drawing: calc(var(--height) - 35px);
    --words: clamp(12px, var(--drawing) * 0.206, 14px);
  }

  /* ---------- on a phone, with the players: equal gaps ---------- */
  /* The status, the boards, the tracker and the team counts are one block, in the middle of what the
     players and the strip leave. Its gaps are the same, 20px at most, and nothing is smaller than it
     has to be: the gaps shrink first, down to 8px, then the two rows of players, then the boards. */
  .table:not(.wide, .picks) {
    --rows: 1;
    /* The seals at their full size: 54px, and 26px below for the name */
    --seal: 54px;
    --full: min(100vw - 16px, 620px);
    /* The same as in .stack. --gaps: those of the block, and one above and below it */
    --pieces: 0.911;
    --gaps: 6;
    --strip-height: calc(
      39 * var(--k) + max(111 * var(--k), 88px + 11 * var(--k)) +
        max(0px, env(safe-area-inset-bottom, 0px) - 10px)
    );
    /* What is left for the boards and the gaps. The last two: the status and the team counts */
    --left: calc(
      var(--high) - var(--strip-height) - env(safe-area-inset-top, 0px) - 10px - var(--rows) *
        (var(--seal) + 26px) - (var(--rows) - 1) * 26px - var(--line, 26px) - 17px
    );
    --gap: clamp(8px, (var(--left) - var(--pieces) * var(--full)) / var(--gaps), 20px);
    /* What two rows of players give back: 10px for each seal, and 14px between them */
    --squeeze: calc(
      (var(--rows) - 1) *
        clamp(0px, var(--pieces) * var(--full) + 8px * var(--gaps) - var(--left), 34px)
    );
    --coin: calc(var(--seal) - var(--squeeze) * 0.2941);
  }
  .table.crowd:not(.wide, .picks) {
    --rows: 2;
  }
  .table.warn:not(.wide, .picks) {
    --pieces: 1.01;
    --gaps: 7;
  }
  .table:not(.wide) > .top {
    display: contents;
  }
  .table:not(.wide) > .top > .players {
    box-sizing: border-box;
    flex: none;
    width: min(100%, 480px);
    padding: calc(env(safe-area-inset-top, 0px) + 10px) 8px 0;
    row-gap: calc(26px - var(--squeeze) * 0.4118);
  }
  .table:not(.wide) > .top > .title {
    flex: none;
    width: min(100%, 480px);
    margin: auto 0 var(--gap);
  }
  .table:not(.wide, .picks) > .boards {
    flex: none;
    margin-bottom: auto;
    container-type: normal;
  }
  .table:not(.wide, .picks) .stack {
    --board: min(var(--full), (var(--left) + var(--squeeze) - 8px * var(--gaps)) / var(--pieces));
    height: auto;
    gap: var(--gap);
  }

  /* ---------- what is yours ---------- */
  .bar:not(.on) {
    display: contents;
  }
  .bar.on {
    flex: none;
    max-width: 100%;
  }
  .own.strip {
    --role: calc(79 * var(--k));
    --ballot: min(100 * var(--k), (min(100vw, 480px) - 192px) / 2);
    flex: none;
    display: flex;
    justify-content: center;
    gap: 9px;
    width: 100%;
    padding: calc(27 * var(--k)) 12px
      calc(12 * var(--k) + max(0px, env(safe-area-inset-bottom, 0px) - 10px));
  }
  .keys {
    flex: none;
    display: grid;
    gap: calc(11 * var(--k));
    align-content: start;
  }
  .keys .stamp {
    width: max(44px, 46 * var(--k));
    height: max(44px, 46 * var(--k));
  }
  /* a column for the liberals, a sword for the fascists */
  .pillar {
    flex: none;
    width: 15px;
    height: calc(108 * var(--k));
    background: url(../art/end/column.svg) 50%/100% 100% no-repeat;
  }
  .red > .pillar {
    background-image: url(../art/end/sword.svg);
  }
  .own-plate {
    position: absolute;
    z-index: 1;
    left: 50%;
    bottom: -6px;
    transform: translateX(-50%);
  }
  .votes {
    display: flex;
    flex: 0 1 auto;
    /* or they get as tall as the role beside them */
    align-items: flex-start;
    justify-content: center;
    gap: 8px;
    margin-top: calc(18 * var(--k));
  }
  .over {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: calc(12 * var(--k));
    min-width: 0;
    max-width: 260px;
    text-align: center;
  }
  .over > .btn {
    width: 100%;
    min-height: calc(62 * var(--k));
    padding: 4px 8px;
    font-size: min(25 * var(--k), 6vw);
    white-space: nowrap;
  }
  .watching {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: calc(100 * var(--k));
  }
  /* The button to react is at the right: the piles make room for it */
  .teams.beside {
    padding-right: 66px;
  }
  @media (max-width: 389px) {
    .table:has(.beside) .stack {
      --rest: 92px;
    }
    .teams.beside {
      gap: 4px;
      padding: 0 60px 0 8px;
    }
    .beside > :global([role="img"]),
    .beside > :global([role="img"]:last-child) {
      flex-direction: column;
      gap: 3px;
      font-size: 11px;
    }
  }
  @media (max-width: 359px) {
    .table:not(.wide, .picks) {
      --seal: 47px;
    }
    .teams.between:not(.beside) {
      gap: 4px;
      padding: 0 8px;
    }
    .between:not(.beside) > :global([role="img"]) {
      gap: 4px;
      font-size: 11px;
    }
    .players :global(.seat > .tag) {
      min-width: 0;
      padding: 0 3px;
      font-size: 7.6px;
      letter-spacing: 0;
    }
    .players :global(.seat > .name) {
      max-width: 62px;
      font-size: 11.5px;
    }
    .strip > .pillar {
      display: none;
    }
    .own.strip {
      --ballot: calc((100vw - 170px) / 2);
    }
  }

  /* ---------- on a computer: the panel on the right ---------- */
  .table.wide {
    --side: clamp(358px, 30vw, 100vh * 0.56);
    --gap: max(16px, 2.6vh);
    display: grid;
    /* As high as the window, or as the panel on the right needs: the page scrolls then */
    height: auto;
    min-height: max(480px, 100vh);
    grid-template: auto minmax(min-content, 1fr) / minmax(0, 1fr) var(--side);
    gap: calc(var(--gap) * 0.7) var(--gap);
    align-items: stretch;
    padding: var(--gap);
  }
  @supports (height: 100dvh) {
    .table.wide {
      min-height: max(480px, 100dvh);
    }
  }
  .wide > .boards {
    grid-area: 1/1 / -1 / 2;
  }
  /* Messages lie over the boards, and leave the players and the choices on the right free */
  .wide > :global(.messages) {
    right: calc(var(--side) + var(--gap) * 2);
    left: var(--gap);
  }
  .wide .stack {
    --share: 0.9;
    --rest: 60px;
    --pile: calc(var(--board) * 0.055);
  }
  .wide .stack.warn {
    --share: 0.99;
    --rest: 72px;
  }
  @supports (width: 1cqh) {
    .wide .stack {
      --board: min(100cqw, (100cqh - var(--rest)) / var(--share));
    }
  }
  .wide .mid {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .wide .track {
    width: 68%;
  }
  .wide .mid :global([role="img"]:not(.tracker)) {
    white-space: nowrap;
  }
  .wide > .top {
    grid-area: 1/2;
    width: auto;
    padding: 24px 8px 16px;
  }
  .wide .players {
    padding: 0 4px;
    gap: 14px 0;
  }
  .wide:not(.crowd) .players > li {
    flex-basis: 33.33%;
  }
  .wide .title {
    margin-top: 14px;
    min-height: 44px;
    font-size: 24px;
  }
  .wide > .bar.on {
    grid-area: 1/2 / -1 / 3;
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
  }
  .wide > .own {
    --role: min(100px, 13vh);
    --ballot: min(150px, (var(--side) - 70px) / 2);
    grid-area: 2/2;
    display: grid;
    grid-template: minmax(min-content, 1fr) auto auto auto / auto minmax(0, 1fr);
    gap: 12px;
    padding: 22px;
  }
  /* a low window: everything fits down to 600px, then the page scrolls */
  @media (max-height: 740px) {
    .wide > .top {
      padding: 14px 8px;
    }
    .wide .title {
      margin-top: 8px;
    }
    .wide > .own:not(.foot) {
      --role: 60px;
      --ballot: min(150px, (var(--side) - 70px) / 2, max(84px, (100vh - 546px) * 1.39));
      padding: 16px 22px;
    }
  }
  /* The President picks: the panel holds the players, and at its bottom what is yours */
  .wide .bar :global(.picking) {
    width: 100%;
    --W: calc(var(--side) - 24px);
    --name-line: 22px;
    --gap: 12px;
    /* the seals take what the title, the button and the role card leave */
    --taken: 373px;
    --s: clamp(
      36px,
      (
          100vh - var(--taken) - var(--rows) * (10px + var(--name-line)) - (var(--rows) - 1) *
            var(--gap)
        ) / (var(--rows) * 1.12),
      min(100px, (var(--W) - 60px) / 3)
    );
    --row: calc(var(--s) * 1.12 + 10px + var(--name-line));
    --hang: calc(var(--s) * 1.1186 - 24px);
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: 8px 4px 128px;
    background: none;
  }
  /* The others: the President's seal, and a text on two lines */
  .wide .bar :global(.picking.waits) {
    --taken: 415px;
  }
  .wide .bar :global(.picking::after),
  .wide .bar :global(.picking > header > .stamp) {
    display: none;
  }
  .wide .bar :global(.picking > header) {
    height: auto;
    padding: 12px 8px;
  }
  .wide .bar :global(.picking h2) {
    font-size: 31px;
    line-height: 36px;
  }
  .wide .bar :global(.picking .question) {
    font-size: 17px;
  }
  .wide .bar :global(.choices) {
    flex: 1;
    align-content: center;
    gap: var(--gap) 0;
  }
  .wide .bar :global(.choice) {
    flex-basis: 33.33%;
  }
  .wide .bar :global(.choice > .tag) {
    width: max-content;
    min-width: max(64px, var(--s) * 0.98);
    height: 23px;
    padding: 0 9px;
    font-size: clamp(9.8px, var(--s) * 0.145, 11.5px);
  }
  .wide .bar :global(.choice > .name) {
    font-size: 14.5px;
  }
  .wide .bar :global(.picking > .btn) {
    width: calc(100% - 20px);
    min-height: 58px;
    margin-top: 10px;
  }
  @media (max-height: 640px) {
    .wide .bar :global(.picking) {
      --name-line: 18px;
      --gap: 4px;
    }
  }
  .wide > .own.foot {
    z-index: 1;
    grid-area: 2/2;
    grid-template-rows: 0 0 1fr auto;
    align-self: end;
    gap: 6px 12px;
  }
  .wide > .foot .role {
    --role: 74px;
  }
  .wide .pillar {
    display: none;
  }
  .wide .votes {
    grid-area: 1/1 / 2 / -1;
    align-self: center;
  }
  .wide .over {
    grid-area: 1/1 / 3 / -1;
    align-self: center;
    justify-self: center;
    width: 100%;
  }
  .wide .watching {
    grid-area: 1/1 / 2 / -1;
    align-self: center;
    justify-content: center;
  }
  .wide .role {
    grid-area: 3/1 / 5 / 2;
    align-self: end;
  }
  .wide .own .teams {
    grid-area: 3/2;
    align-self: end;
    justify-self: end;
  }
  .wide .keys {
    grid-area: 4/2;
    grid-auto-flow: column;
    justify-self: end;
  }
</style>
