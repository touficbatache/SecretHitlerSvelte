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
   * The default slot is for what lies over the table.
   */
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import { ballotFace, hasElectionSucceeded } from "$lib/ballots"
  import CountDown from "$lib/components/CountDown.svelte"
  import membershipFascist from "$lib/design/art/membership-fascist.svg"
  import membershipLiberal from "$lib/design/art/membership-liberal.svg"
  import policyFascist from "$lib/design/art/policy-fascist.svg"
  import policyLiberal from "$lib/design/art/policy-liberal.svg"
  import Board from "$lib/design/Board.svelte"
  import { knownCharacter } from "$lib/design/candidates"
  import Card from "$lib/design/Card.svelte"
  import type { Character } from "$lib/design/characters"
  import Icon from "$lib/design/Icon.svelte"
  import { teamName } from "$lib/design/move_words"
  import Pile from "$lib/design/Pile.svelte"
  import type { ReconnectingWords } from "$lib/design/reconnecting"
  import RoleCard from "$lib/design/RoleCard.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"
  import Seat, { PLATES } from "$lib/design/Seat.svelte"
  import Tracker from "$lib/design/Tracker.svelte"
  import type { GameData } from "$lib/game_data"
  import { winningTeam } from "$lib/game_ending"
  import type { Player } from "$lib/player"
  import { teamPanelPlayers } from "$lib/teams"

  export let gameData: GameData
  /** What happens now, in the words of the page. */
  export let title: string | undefined = undefined
  /** Who the game waits for, in place of the title. */
  export let reconnecting: ReconnectingWords | undefined = undefined
  /** The slot "bar" is shown: the President picks a player, or the government holds policies. */
  export let hasBar: boolean = false
  /** The vote is on its way. */
  export let isSending: boolean = false
  export let watching: boolean = false

  const dispatch: EventDispatcher<{ info: null; leave: null; result: null; vote: boolean }> =
    createEventDispatcher<{ info: null; leave: null; result: null; vote: boolean }>()

  // The cards that have to be read come with the table too: without its picture, a card is blank
  onMount(() => {
    for (const picture of [policyFascist, policyLiberal, membershipFascist, membershipLiberal]) {
      new Image().src = picture
    }
  })

  let innerWidth: number = 0
  let innerHeight: number = 0
  $: isWide = innerWidth >= 900 && innerWidth > innerHeight

  $: players = gameData.players
  $: self = players.self
  $: team = self === undefined ? undefined : self.membership
  $: colour = team === undefined ? "" : team === "liberal" ? "blue" : "red"
  $: ownCharacter = self?.assetReference as Character | undefined
  // On a phone your own card is just below. The panel has room for everybody
  $: seated = isWide ? players.all : players.others

  $: isCrowded = seated.length > (isWide ? 6 : 5)

  $: seatSize = isWide ? (isCrowded ? 50 : 62) : (isCrowded ? 44 : 54) - (innerWidth < 360 ? 7 : 0)

  $: liberals = teamPanelPlayers(gameData.pictures, "liberal").length
  $: fascists = teamPanelPlayers(gameData.pictures, "fascist").length

  $: liberalPolicies = gameData.policies.board?.liberal ?? 0
  $: fascistPolicies = gameData.policies.board?.fascist ?? 0
  /** The game is over, and the player came back to the boards: no role is secret any more. */
  $: winner = winningTeam(gameData)
  $: isHitlerDangerous = fascistPolicies >= 3 && gameData.status !== "gameEnded"
  $: fails = Math.min(3, Math.max(0, gameData.electionTracker)) as 0 | 1 | 2 | 3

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

  $: hasPiles = hasBar && gameData.status === "legislativeSession"

  $: isVoteOpen = gameData.subStatus === "election_voting"
  $: hasVoteEnded = gameData.subStatus === "election_votingEnded"
  $: sentVote = isVoteOpen || hasVoteEnded ? self?.vote() : undefined
  $: canVote = isVoteOpen && self !== undefined && !self.isExecuted && sentVote === undefined

  // The ballot stays picked until the vote shows in the game, so a vote that failed can be sent again
  let picked: boolean | undefined
  $: if (!canVote) picked = undefined
  $: shownVote = canVote ? picked : typeof sentVote === "boolean" ? sentVote : undefined

  $: said = hasVoteEnded
    ? hasElectionSucceeded(gameData.currentSession, players.alive().length)
      ? "The Government has succeeded"
      : "The Government has failed"
    : title
  // Who has to play stands out: "The President" is choosing..., "Your turn:" cast your vote
  $: parts = /^(The President|The Chancellor|The Government|Your turn:)( .*)$/.exec(said ?? "")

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
    class="table"
    class:crowd={isCrowded}
    class:picks={hasBar}
    class:piles={hasPiles}
    class:wide={isWide}
  >
    {#if !hasBar}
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
                plate={winner === undefined ? plateOf(player, eligibleIds) : undefined}
                size={seatSize}
              />
            </li>
          {/each}
        </ul>
        <h1 class="title e ts" role="status">
          {#if reconnecting !== undefined}<Icon name="spinner" size={21} />{/if}
          <span
            >{#if reconnecting !== undefined}<b>{reconnecting.who}</b
              >{reconnecting.rest}{:else if parts !== null}<b>{parts[1]}</b
              >{parts[2]}{:else}{said ?? ""}{/if}</span
          >
          {#if gameData.pendingTransition !== undefined}
            <CountDown
              classContainer="count"
              classNumber="number"
              until={gameData.pendingTransition.at}
            />
          {/if}
        </h1>
      </section>
    {/if}

    <section aria-label="Boards" class="boards">
      <div class="stack" class:warn={isHitlerDangerous}>
        <Board isNew={news === "liberal"} policies={liberalPolicies} team="liberal" />
        <Board
          isNew={news === "fascist"}
          players={players.all.length}
          policies={fascistPolicies}
          team="fascist"
        />
        <div class="mid">
          <div class="track"><Tracker {fails} /></div>
          {#if isWide}
            <Pile count={gameData.policies.drawPileCount} name="Draw" width="var(--pile)" />
            <Pile count={gameData.policies.discardPileCount} name="Discard" width="var(--pile)" />
          {/if}
        </div>
        {#if isHitlerDangerous}
          <p class="alert" role="alert">
            <span>Fascists win if Hitler is elected Chancellor</span>
          </p>
        {/if}
        {#if !isWide}
          <div class="teams" class:between={hasPiles}>
            {#if hasPiles}
              <Pile count={gameData.policies.drawPileCount} name="Draw" width="var(--pile)" />
            {/if}
            <span class="tag blue">{liberals} liberals</span>
            <span class="tag red">{fascists} fascists</span>
            {#if hasPiles}
              <Pile count={gameData.policies.discardPileCount} name="Discard" width="var(--pile)" />
            {/if}
          </div>
        {/if}
      </div>
    </section>

    <!-- Always there, so that what it holds keeps what it knows from one step to the next -->
    <div class="bar {hasBar && isWide ? `panel ${colour}` : ''}" class:on={hasBar}>
      <slot name="bar" />
    </div>

    {#if !hasBar || isWide}
      <section
        aria-label="Your cards"
        class="own {hasBar ? 'foot' : isWide ? 'panel' : 'strip'} {colour}"
        class:dotted={!isWide && team === undefined}
      >
        <div class="keys">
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
            aria-label={watching ? "Stop watching" : "Leave for now"}
            class="stamp {colour}"
            on:click={() => dispatch("leave")}
            title={watching ? "Stop watching" : "Leave for now"}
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
          <!-- On a phone, the button takes the place of the role card once a ballot is picked -->
          {#if ownCharacter !== undefined && (isWide || !canVote || picked === undefined)}
            <div class="role">
              <RoleCard character={ownCharacter} isExecuted={self?.isExecuted} width="var(--role)">
                {#if ownPlate !== undefined}
                  <span class="tag own-plate {PLATES[ownPlate]}">{ownPlate.toUpperCase()}</span>
                {/if}
              </RoleCard>
            </div>
          {/if}
          {#if canVote && (isWide || picked !== undefined)}
            <button
              class="btn green cast"
              disabled={picked === undefined || isSending}
              on:click={() => picked !== undefined && dispatch("vote", picked)}
              type="button"
            >
              <span class="e">Vote</span>
            </button>
          {/if}
          {#if winner !== undefined}
            <div class="over">
              <p class="ts">{teamName(winner)} won the game</p>
              <button class="btn again" on:click={() => dispatch("result")} type="button">
                <span class="e">See the result</span>
              </button>
            </div>
          {:else if self?.isExecuted !== true && !hasBar}
            <div class="votes">
              {#if canVote || sentVote !== undefined}
                <p class="ts" role="status">
                  {#if canVote}{picked === undefined ? "Vote" : ""}{:else if isVoteOpen}Waiting for
                    all votes...{/if}
                </p>
                <div aria-label="Your ballots" class:asks={canVote} role="group">
                  <Card
                    button={canVote}
                    chosen={shownVote}
                    disabled={isSending}
                    kind="ballot-ja"
                    on:click={() => (picked = true)}
                    width="var(--ballot)"
                  />
                  <Card
                    button={canVote}
                    chosen={shownVote === undefined ? undefined : !shownVote}
                    disabled={isSending}
                    kind="ballot-nein"
                    on:click={() => (picked = false)}
                    width="var(--ballot)"
                  />
                </div>
              {:else}
                <div class="idle">
                  <Card kind="ballot-back" width="var(--ballot)" />
                  <Card kind="ballot-back" width="var(--ballot)" />
                </div>
              {/if}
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
    flex: none;
    box-sizing: border-box;
    width: min(100%, 480px);
    padding-top: calc(env(safe-area-inset-top, 0px) + 10px);
  }
  .players {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: calc(12 * var(--k)) 0;
  }
  .table .players {
    padding: 0 8px;
  }
  .players > li {
    flex: 0 0 20%;
    display: flex;
    justify-content: center;
    min-width: 0;
  }
  .title {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 26px;
    font-size: min(22px, 5vw);
    text-align: center;
  }
  .table .title {
    margin-top: calc(9 * var(--k));
    padding: 0 8px;
  }
  .title b {
    font-weight: inherit;
    color: var(--amber);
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
    flex: 0 1 auto;
    text-align: center;
  }
  .votes > p {
    height: 21px;
    font-size: min(16px, 4.2vw);
    line-height: 21px;
    white-space: nowrap;
    color: var(--amber);
  }
  .votes > div {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin-top: calc(11 * var(--k));
  }
  .votes :global(.chosen) {
    transform: none;
  }
  .votes > .idle {
    margin-top: calc(18 * var(--k));
  }
  .strip > .cast {
    flex: none;
    align-self: center;
    width: var(--role);
    min-height: calc(66 * var(--k));
    padding: 4px;
    font-size: calc(25 * var(--k));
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
  @media (max-width: 359px) {
    .teams.between {
      gap: 4px;
      padding: 0 8px;
    }
    .between > :global([role="img"]) {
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
    text-wrap: balance;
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
      padding: 14px 8px 8px;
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
  .wide .cast {
    grid-area: 2/1 / 3 / -1;
    min-height: 56px;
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
