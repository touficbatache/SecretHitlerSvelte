<script lang="ts">
  import { onDestroy } from "svelte"

  import AccountWindow from "$lib/design/AccountWindow.svelte"
  import couldntJoin from "$lib/design/art/notices/couldnt-join.svg"
  import nothingHere from "$lib/design/art/notices/nothing-here.svg"
  import question from "$lib/design/art/notices/question.svg"
  import Countdown from "$lib/design/Countdown.svelte"
  import Group from "$lib/design/gallery/Group.svelte"
  import Tile from "$lib/design/gallery/Tile.svelte"
  import Variant from "$lib/design/gallery/Variant.svelte"
  import GameCode from "$lib/design/GameCode.svelte"
  import GamesPlayed from "$lib/design/GamesPlayed.svelte"
  import GameTicket from "$lib/design/GameTicket.svelte"
  import HomeMenu from "$lib/design/HomeMenu.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import Leaderboard from "$lib/design/Leaderboard.svelte"
  import MenuRow from "$lib/design/MenuRow.svelte"
  import Message from "$lib/design/Message.svelte"
  import NicknameBox from "$lib/design/NicknameBox.svelte"
  import PickBar from "$lib/design/PickBar.svelte"
  import type { Candidate } from "$lib/design/picking"
  import PlayerWindow from "$lib/design/PlayerWindow.svelte"
  import ProfileWindow from "$lib/design/ProfileWindow.svelte"
  import PublicGameTicket from "$lib/design/PublicGameTicket.svelte"
  import { somebody } from "$lib/design/screens/previews/players"
  import {
    FIRST_GAMES,
    MANY_GAMES,
    NO_GAMES,
    THEIR_RECORD,
  } from "$lib/design/screens/previews/stats"
  import RulesDrawing from "$lib/design/screens/RulesDrawing.svelte"
  import Seat from "$lib/design/Seat.svelte"
  import TeamRow from "$lib/design/TeamRow.svelte"
  import TornTicket from "$lib/design/TornTicket.svelte"
  import Window from "$lib/design/Window.svelte"
  import WinsBanners from "$lib/design/WinsBanners.svelte"
  import WinsBox from "$lib/design/WinsBox.svelte"
  import { type Stats, winsOf } from "$lib/stats"
  import type { Wins } from "$lib/wins"

  // A closed window comes straight back: there is nothing behind it to go to on this page
  let round: number = 0

  // The countdowns of the page go 3, 2, 1, and start again
  let seconds: number = 3
  const ticker: ReturnType<typeof setInterval> = setInterval(() => {
    seconds = seconds === 1 ? 3 : seconds - 1
  }, 1000)
  onDestroy(() => clearInterval(ticker))

  const EMAIL: string = "player@example.com"
  const PHONE: string = "+12025550143"
  const PLAYER: { name: string; wins: Wins; stats: Stats } = {
    name: "vivi",
    wins: { liberal: 7, fascist: 5 },
    stats: MANY_GAMES,
  }

  const FIVE: Candidate[] = [
    { id: "phishman", name: "phishman", obstacle: "Last term" },
    { id: "sambankman", name: "sambankman" },
    { id: "seif", name: "seif" },
    { id: "loyloiloy", name: "loyloiloy", obstacle: "Last term" },
    { id: "olivier", name: "olivier" },
  ]
  const NINE: Candidate[] = [
    { id: "phishman", name: "phishman" },
    { id: "sambankman", name: "sambankman", character: "fascist_snake" },
    { id: "seif", name: "seif", character: "hitler" },
    { id: "loyloiloy", name: "loyloiloy" },
    { id: "olivier", name: "olivier" },
    { id: "vivi", name: "vivi" },
    { id: "saba", name: "saba", isReconnecting: true },
    { id: "dali", name: "dali", obstacle: "Executed" },
    { id: "rim", name: "rim" },
  ]

  /** What the others see meanwhile: you are among them. */
  const WAITING: Candidate[] = [
    { id: "phishman", name: "phishman", obstacle: "Last term" },
    { id: "rim", name: "rim", character: "liberal_6", isSelf: true },
    { id: "seif", name: "seif" },
    { id: "loyloiloy", name: "loyloiloy", obstacle: "Last term" },
    { id: "olivier", name: "olivier" },
  ]

  /** For what depends neither on the last term nor on an execution. */
  const FREE: Candidate[] = NINE.map(({ id, name }) => ({ id, name }))

  // The same numbers as in How to play (Rules.svelte)
  const TEAMS: { name: string; counts: number[] }[] = [
    { name: "Players", counts: [5, 6, 7, 8, 9, 10] },
    { name: "Liberals", counts: [3, 4, 4, 5, 5, 6] },
    { name: "Fascists", counts: [1, 1, 2, 2, 3, 3] },
  ]
  const SIZES: string[] = ["5 or 6 players", "7 or 8 players", "9 or 10 players"]
  const POWERS: { policy: string; bySize: string[] }[] = [
    { policy: "1st", bySize: ["–", "–", "Investigation"] },
    { policy: "2nd", bySize: ["–", "Investigation", "Investigation"] },
    { policy: "3rd", bySize: ["Policy peek", "Special election", "Special election"] },
    { policy: "4th", bySize: ["Execution", "Execution", "Execution"] },
    { policy: "5th", bySize: ["Execution", "Execution", "Execution"] },
  ]
</script>

<Group name="Panels and labels">
  <Tile id="window" isWide on="quilt">
    <Variant name={["title, dotted line and close button", "phone width"]}>
      <div class="w330">
        {#key round}
          <Window on:close={() => round++} title="Join game">
            <div class="stack lower">
              <MenuRow icon="list">Public games</MenuRow>
              <button class="btn"><span class="e">Join</span></button>
            </div>
          </Window>
        {/key}
      </div>
    </Variant>
    <Variant name="question or message with one or two buttons">
      <div class="w330">
        <Window canClose={false} icon="warning" title="Leave for now?">
          <p>The game will wait for you. Rejoin from Game history.</p>
          <div class="pair">
            <button class="btn small dark"><span class="e">Cancel</span></button>
            <button class="btn small"><span class="e">Leave for now</span></button>
          </div>
        </Window>
      </div>
    </Variant>
    <Variant name="no close button (nickname)">
      <div class="w330">
        <Window canClose={false} title="Your teammates still can't recognize you!">
          <p>Choose a nickname 😎</p>
          <div class="field">
            <input aria-label="Your nickname" placeholder="Your nickname" type="text" />
          </div>
          <p class="muted hint">2 to 10 letters or digits</p>
          <button class="btn"><span class="e">Save</span></button>
        </Window>
      </div>
    </Variant>
    <Variant name="full page, with a back button where there is one">
      <div class="quilt phone-screen">
        <Window isPage title="Game history">
          <ul class="games">
            <GameTicket code="902417" facts={["8 players", "Nov 2026"]} result="fascist win" />
            <GameTicket code="118350" facts={["5 players", "Nov 2026"]} result="liberal win" />
          </ul>
        </Window>
      </div>
    </Variant>
    <Variant name={["scrolling long text", "desktop width"]}>
      <div class="w560">
        <Window title="How to play">
          <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
          <div
            aria-label="Example of a long text"
            class="reading scroll"
            role="region"
            tabindex="0"
          >
            <p>
              At the start of the game, each player gets a secret role: liberal, fascist, or Hitler.
            </p>
            <h3>How to win</h3>
            <p>Liberals win when their board is filled, meaning 5 liberal policies are enacted.</p>
            <p>Fascists win when their board is filled, meaning 6 fascist policies are enacted.</p>
            <h3>Election tracker</h3>
            <p>
              Each time a government is voted down, the tracker moves one step. At 3, the policy at
              the top of the pile is enacted by itself. If that policy comes with a power, nobody
              gets it. The term limits are also lifted for the next election.
            </p>
            <p>The tracker goes back to 0 whenever a policy is enacted.</p>
          </div>
        </Window>
      </div>
    </Variant>
  </Tile>

  <Tile id="home-menu" isWide on="quilt">
    <Variant name={["all its lines", "streamer mode on"]}>
      <div class="w330"><HomeMenu isStreamer /></div>
    </Variant>
    <Variant name="without Install app, which only shows where it works">
      <div class="w330"><HomeMenu /></div>
    </Variant>
    <Variant name="signed out">
      <div class="w330"><HomeMenu isSignedIn={false} /></div>
    </Variant>
  </Tile>

  <Tile id="wins-box" isWide on="quilt">
    <Variant name="phone, beside Install app">
      <WinsBox {...PLAYER} width={145} />
    </Variant>
    <Variant name="phone, with more room">
      <WinsBox {...PLAYER} width={233} />
    </Variant>
    <Variant name="computer">
      <WinsBox {...PLAYER} size="desktop" width={257} />
    </Variant>
    <Variant name="long name, many wins">
      <WinsBox name="sambankman" width={233} wins={{ liberal: 74, fascist: 54 }} />
    </Variant>
    <Variant name="one win">
      <WinsBox name="vivi" width={233} wins={{ liberal: 1, fascist: 0 }} />
    </Variant>
    <Variant name="loading: a blur that shimmers">
      <WinsBox isLoading name="vivi" width={233} wins={undefined} />
    </Variant>
    <Variant name="without the numbers, when they couldn't load">
      <WinsBox name="vivi" width={233} wins={undefined} />
    </Variant>
  </Tile>

  <Tile id="nickname-box" on="quilt">
    <Variant name="nickname and its button">
      <div class="w330 room"><NicknameBox name="vivi" /></div>
    </Variant>
    <Variant name="of another player">
      <div class="w330"><NicknameBox canEdit={false} name="seif" /></div>
    </Variant>
  </Tile>

  <Tile id="wins-banners" isWide on="quilt">
    <Variant name="wins of each team, and the total">
      <div class="w330"><WinsBanners wins={PLAYER.wins} /></div>
    </Variant>
    <Variant name="loading: a blur that shimmers">
      <div class="w330"><WinsBanners isLoading wins={undefined} /></div>
    </Variant>
  </Tile>

  <Tile id="games-played" on="quilt">
    <Variant name="number of games">
      <div class="w330"><GamesPlayed count={19} /></div>
    </Variant>
    <Variant name="from 1000 games">
      <div class="w330"><GamesPlayed count={1234} /></div>
    </Variant>
    <Variant name="loading: a blur that shimmers">
      <div class="w330"><GamesPlayed count={undefined} /></div>
    </Variant>
  </Tile>

  <Tile id="profile-window" isWide on="quilt">
    <Variant name="window, on a computer">
      <div class="w1000"><ProfileWindow {...PLAYER} /></div>
    </Variant>
    <Variant name="page, on a phone">
      <div class="quilt phone"><ProfileWindow {...PLAYER} isPage /></div>
    </Variant>
    <Variant name="after the first games">
      <div class="quilt phone">
        <ProfileWindow isPage name="vivi" stats={FIRST_GAMES} wins={winsOf(FIRST_GAMES.record)} />
      </div>
    </Variant>
    <Variant name="without any game">
      <div class="quilt phone">
        <ProfileWindow isPage name="vivi" stats={NO_GAMES} wins={winsOf(NO_GAMES.record)} />
      </div>
    </Variant>
    <Variant name="loading">
      <div class="quilt phone">
        <ProfileWindow areWinsLoading isPage name="vivi" stats={undefined} wins={undefined} />
      </div>
    </Variant>
    <Variant name="couldn't load">
      <div class="quilt phone"><ProfileWindow {...PLAYER} isPage stats="failed" /></div>
    </Variant>
  </Tile>

  <Tile id="leaderboard" isWide on="quilt">
    <Variant name="window, on a computer">
      <div class="w560"><Leaderboard name="vivi" stats={MANY_GAMES} /></div>
    </Variant>
    <Variant name="page, on a phone">
      <div class="quilt phone"><Leaderboard isPage name="vivi" stats={MANY_GAMES} /></div>
    </Variant>
  </Tile>

  <Tile id="player-window" isWide on="quilt">
    <Variant name="window, on a computer">
      <div class="w1000">
        <PlayerWindow player={MANY_GAMES.players[0]} record={THEIR_RECORD} />
      </div>
    </Variant>
    <Variant name="page, on a phone">
      <div class="quilt phone">
        <PlayerWindow isPage player={MANY_GAMES.players[0]} record={THEIR_RECORD} />
      </div>
    </Variant>
    <Variant name="loading">
      <div class="quilt phone">
        <PlayerWindow isPage player={MANY_GAMES.players[0]} record={undefined} />
      </div>
    </Variant>
    <Variant name="couldn't load">
      <div class="quilt phone">
        <PlayerWindow isPage player={MANY_GAMES.players[0]} record="failed" />
      </div>
    </Variant>
  </Tile>

  <Tile id="account-window" isWide on="quilt">
    <Variant name="phone number, Google not added">
      <div class="w330"><AccountWindow email={EMAIL} phone={PHONE} /></div>
    </Variant>
    <Variant name={["with a password", "Google added"]}>
      <div class="w330">
        <AccountWindow email={EMAIL} google={EMAIL} hasPassword notice="Google added." />
      </div>
    </Variant>
    <Variant name={["everything at once", "error"]}>
      <div class="w330">
        <AccountWindow
          email={EMAIL}
          error="Couldn't connect. Check your connection."
          hasPassword
          phone={PHONE}
        />
      </div>
    </Variant>
    <Variant name="busy">
      <div class="w330">
        <AccountWindow doing="addGoogle" email={EMAIL} hasPassword phone={PHONE} />
      </div>
    </Variant>
    <Variant name="streamer mode">
      <div class="w330">
        <AccountWindow email={EMAIL} google={EMAIL} isStreaming phone={PHONE} />
      </div>
    </Variant>
    <Variant name="full page, on a phone">
      <div class="quilt phone"><AccountWindow email={EMAIL} isPage phone={PHONE} /></div>
    </Variant>
  </Tile>

  <Tile id="side-panel" isWide on="quilt">
    <Variant name="dark: the players and what happens now">
      <div class="panel side">
        <div class="seats">
          <Seat name="phishman" plate="President" />
          <Seat name="seif" plate="Chancellor" />
          <Seat name="vivi" />
          <Seat name="olivier" />
        </div>
        <hr class="dots" />
        <p class="status e ts">The President is choosing their Chancellor</p>
      </div>
    </Variant>
    <Variant name="blue (liberal)"><div class="blue panel side" /></Variant>
    <Variant name="red (fascist and Hitler)"><div class="panel red side" /></Variant>
  </Tile>

  <Tile id="election-sign" on="blue">
    <Variant name="vote open, or government elected">
      <div class="banner green sign">Election</div>
    </Variant>
    <Variant name="government rejected"><div class="banner red sign">Rejected</div></Variant>
  </Tile>

  <Tile id="pick-bar" isWide on="quilt">
    <Variant name="nobody is picked yet">
      <div class="phone-width">
        <PickBar players={FIVE} reason="nomination" team="liberal" />
      </div>
    </Variant>
    <Variant name={["6 to 9 other players: two rows", "teammates a fascist knows"]}>
      <div class="phone-width">
        <PickBar picked="vivi" players={NINE} reason="execution" team="fascist" />
      </div>
    </Variant>
    <Variant name="somebody else picks">
      <div class="phone-width">
        <PickBar
          players={WAITING}
          president={somebody("georges", "liberal_5")}
          reason="nomination"
          team="liberal"
        />
      </div>
    </Variant>
    <Variant name="watching a game: no team colour">
      <div class="phone-width">
        <PickBar
          players={FREE}
          president={somebody("georges", "liberal_5")}
          reason="specialElection"
        />
      </div>
    </Variant>
    <Variant name="move being sent">
      <div class="phone-width">
        <PickBar isSending picked="seif" players={FIVE} reason="nomination" team="liberal" />
      </div>
    </Variant>
    <Variant name="move failed">
      <div class="phone-width">
        <PickBar
          error="Your login has expired. Try again, or reload the page."
          picked="seif"
          players={FREE}
          reason="investigation"
          team="liberal"
        />
      </div>
    </Variant>
    <Variant name="above Safari's bar on an iPhone">
      <div class="phone-width in-safari">
        <PickBar players={FREE} reason="specialElection" team="liberal" />
      </div>
    </Variant>
  </Tile>

  <Tile id="bottom-bar" isWide on="quilt">
    <Variant isWide name={["dark, tall (home)", "desktop"]}>
      <div class="strip dotted" style="height: 150px" />
    </Variant>
    <Variant name={["blue (liberal)", "phone, full width"]}>
      <div class="strip blue phone" />
    </Variant>
    <Variant name="red (fascist and Hitler)"><div class="strip red phone" /></Variant>
    <Variant name="dark, low (watching a game)">
      <div class="strip dotted phone low-bar" style="height: 84px">
        <span class="waiting"><Icon name="watch" size={21} />Watching</span>
      </div>
    </Variant>
  </Tile>

  <Tile id="team-ornaments">
    <Variant name="blue column"><span class="column" style="height: 240px" /></Variant>
    <Variant name="red sword"><span class="sword" style="height: 240px" /></Variant>
    <Variant name="large (end screens)">
      <span class="pair"
        ><span class="column" style="height: 200px" /><span
          class="sword"
          style="height: 200px"
        /></span
      >
    </Variant>
    <Variant name="small (bottom bar)">
      <span class="pair small-ornaments">
        <span class="column" style="--q: 0.43px; height: 110px" />
        <span class="sword" style="--q: 0.38px; height: 110px" />
      </span>
    </Variant>
  </Tile>

  <Tile id="status-line" on="quilt">
    <Variant isWide name="gold heading">
      <p class="status e ts">The President is choosing their Chancellor</p>
    </Variant>
    <Variant isWide name="with a smaller second line">
      <p class="status e ts">
        Choose 1 policy to discard
        <small>The remaining 2 will go to your Chancellor</small>
      </p>
    </Variant>
    <Variant isWide name="with a note underneath">
      <p class="status e ts">
        The Chancellor is discarding 1 policy
        <small class="note">
          The President refused the Chancellor's veto request, they're now forced to enact a policy
        </small>
      </p>
    </Variant>
    <Variant isWide name="your turn">
      <p class="status e ts">Your turn: choose your Chancellor</p>
    </Variant>
    <Variant isWide name="someone is reconnecting">
      <p class="status e ts">
        <Icon name="spinner" size={22} /> phishman is reconnecting
      </p>
    </Variant>
    <Variant isWide name="what was just enacted, or not">
      <p class="status e ts">A liberal policy was enacted</p>
      <p class="status e ts">The President accepted the veto, no policy was enacted</p>
    </Variant>
    <Variant isWide name="result of a vote, with a tick or a cross">
      <p class="status e ts">The Government has succeeded <Icon name="check" size={22} /></p>
      <p class="status e ts">The Government has failed <Icon name="close" size={22} /></p>
    </Variant>
  </Tile>

  <Tile id="message-strip" isWide on="quilt">
    <Variant name="liberal policy, after 3 failed governments">
      <Message policy="liberal">After 3 failed governments, a liberal policy was enacted</Message>
    </Variant>
    <Variant name={["fascist policy, after 3 failed governments", "with countdown"]}>
      <Message policy="fascist" {seconds}>
        After 3 failed governments, a fascist policy was enacted
      </Message>
    </Variant>
    <Variant name="move being sent">
      <Message icon="spinner">Sending your move…</Message>
    </Variant>
    <Variant name="move failed, with Try again and close">
      <Message closeLabel="Dismiss" icon="warning" isAlert>
        Couldn't reach the game. Check your connection.
        <button class="btn small" slot="action"><span class="e">Try again</span></button>
      </Message>
    </Variant>
    <Variant name="The game is over (button)">
      <Message button icon="reopen">The game is over</Message>
    </Variant>
  </Tile>

  <Tile id="hitler-alert" on="quilt">
    <Variant isWide name="shown from 3 fascist policies">
      <p class="alert"><span>Fascists win if Hitler is elected Chancellor</span></p>
    </Variant>
  </Tile>

  <Tile id="tag">
    <Variant name="blue (3 to 6 liberals)">
      <span class="pair">
        <span class="tag blue">4 liberals</span>
      </span>
    </Variant>
    <Variant name="red (2 to 4 fascists)">
      <span class="pair">
        <span class="tag red">2 fascists</span>
      </span>
    </Variant>
  </Tile>

  <Tile id="team-row" isWide>
    <Variant name="liberal, 3 to 6 players">
      <div class="w330 stack">
        <TeamRow characters={["liberal_1", "liberal_2", "liberal_3"]} count={3} team="liberal" />
        <TeamRow
          characters={[
            "liberal_1",
            "liberal_2",
            "liberal_3",
            "liberal_4",
            "liberal_5",
            "liberal_6",
          ]}
          count={6}
          team="liberal"
        />
      </div>
    </Variant>
    <Variant name={["fascist, 2 to 4 players", "portraits in play"]}>
      <div class="w330 stack">
        <TeamRow characters={["hitler", "fascist_frog"]} count={2} team="fascist" />
        <TeamRow
          characters={["hitler", "fascist_frog", "fascist_lizard", "fascist_snake"]}
          count={4}
          team="fascist"
        />
      </div>
    </Variant>
    <Variant name="unknown heads (avatars hidden)">
      <div class="w330 stack">
        <TeamRow count={4} team="liberal" />
        <TeamRow count={2} team="fascist" />
      </div>
    </Variant>
  </Tile>

  <Tile id="code-tiles">
    <Variant isWide name="cream tiles"><GameCode code="443135" /></Variant>
    <Variant isWide name="hidden digits (streamer mode)">
      <GameCode code="443135" isHidden />
    </Variant>
  </Tile>

  <Tile id="public-game-ticket" isWide on="quilt">
    <Variant name="to join">
      <ul class="games w330">
        <PublicGameTicket
          action="Join"
          game={{ code: "806214", state: "4 of 10 players", facts: ["3m ago"] }}
        />
      </ul>
    </Variant>
    <Variant name="to watch">
      <ul class="games w330">
        <PublicGameTicket
          action="Watch"
          game={{ code: "640852", state: "In progress", facts: ["8 players", "26m ago"] }}
        />
      </ul>
    </Variant>
  </Tile>

  <Tile id="torn-ticket" isWide on="quilt">
    <Variant name="phone, 236 px"><TornTicket width={236} /></Variant>
    <Variant name="computer, 264 px"><TornTicket width={264} /></Variant>
  </Tile>

  <Tile id="notice-drawings" isWide on="quilt">
    <Variant name="yours and another one"><img alt="" src={question} width="236" /></Variant>
    <Variant name="comes back out"><img alt="" src={couldntJoin} width="236" /></Variant>
    <Variant name="carried away"><img alt="" src={nothingHere} width="236" /></Variant>
  </Tile>

  <Tile id="game-ticket" isWide on="quilt">
    <Variant name="fascist win">
      <ul class="games w330">
        <GameTicket code="902417" facts={["8 players", "Nov 2026"]} result="fascist win" />
      </ul>
    </Variant>
    <Variant name="liberal win">
      <ul class="games w330">
        <GameTicket code="118350" facts={["5 players", "Nov 2026"]} isPublic result="liberal win" />
      </ul>
    </Variant>
    <Variant name="ongoing">
      <ul class="games w330">
        <GameTicket
          code="443135"
          facts={["6 players", "Dec 2026"]}
          isPublic
          phase="presidential power"
          result="ongoing"
        />
      </ul>
    </Variant>
    <Variant name="never finished">
      <ul class="games w330">
        <GameTicket code="664208" facts={["5 players", "Nov 2026"]} result="never finished" />
      </ul>
    </Variant>
    <Variant name="not started">
      <ul class="games w330">
        <GameTicket code="660218" facts={["1 player", "Dec 2026"]} result="not started">
          <button aria-label="Copy the code" class="tap" type="button"
            ><Icon name="copy" size={20} /></button
          >
        </GameTicket>
      </ul>
    </Variant>
  </Tile>

  <Tile id="rules-table" isWide>
    <Variant name="team sizes table">
      <div class="w330">
        <table class="numbers">
          {#each TEAMS as { name, counts }}
            <tr>
              <th scope="row">{name}</th>
              {#each counts as count}<td>{count}</td>{/each}
            </tr>
          {/each}
          <tr>
            <th scope="row">Hitler</th>
            <td colspan="6">1 in every game</td>
          </tr>
        </table>
      </div>
    </Variant>
    {#each [-1, 1] as ofGame}
      <Variant name={ofGame < 0 ? "powers table" : "powers table, this game's column highlighted"}>
        <div class="w330">
          <table class="numbers words">
            <tr>
              <th scope="col">Fascist policy</th>
              {#each SIZES as players, index}
                <th class:of-game={index === ofGame} scope="col">
                  {players}
                  {#if index === ofGame}<br /><small>This game</small>{/if}
                </th>
              {/each}
            </tr>
            {#each POWERS as { policy, bySize }}
              <tr>
                <th scope="row">{policy}</th>
                {#each bySize as power, index}
                  <td class:of-game={index === ofGame}>{power}</td>
                {/each}
              </tr>
            {/each}
          </table>
        </div>
      </Variant>
    {/each}
  </Tile>

  <Tile id="rules-drawings" isWide>
    <Variant name="roles and teams">
      <div class="drawings">
        <RulesDrawing name="roles" />
        <RulesDrawing name="who-knows" />
      </div>
    </Variant>
    <Variant name="two ways to win">
      <div class="drawings">
        <RulesDrawing name="liberals-win" />
        <RulesDrawing name="fascists-win" />
      </div>
    </Variant>
    <Variant name="a round">
      <div class="drawings">
        <RulesDrawing name="government" />
        <RulesDrawing name="votes" />
        <RulesDrawing name="legislation" />
        <RulesDrawing name="policies" />
      </div>
    </Variant>
    <Variant name="term limits">
      <div class="drawings">
        <RulesDrawing name="term-limits" />
      </div>
    </Variant>
    <Variant name="election tracker">
      <div class="drawings">
        <RulesDrawing name="tracker" />
      </div>
    </Variant>
    <Variant name="powers">
      <div class="drawings">
        <RulesDrawing name="policy-peek" />
        <RulesDrawing name="investigation" />
        <RulesDrawing name="special-election" />
        <RulesDrawing name="execution" />
      </div>
    </Variant>
    <Variant name="veto">
      <div class="drawings">
        <RulesDrawing name="veto" />
      </div>
    </Variant>
  </Tile>

  <Tile id="countdown" on="quilt">
    <Variant name="small, next to a message">
      <Message policy="liberal" {seconds}>
        After 3 failed governments, a liberal policy was enacted
      </Message>
    </Variant>
    <Variant name="large (intro)"><Countdown isLarge {seconds} /></Variant>
  </Tile>
</Group>

<style>
  .w330 {
    width: 330px;
    max-width: 100%;
  }

  .w1000 {
    width: 1000px;
    max-width: 100%;
  }

  .w560 {
    width: 560px;
    max-width: 100%;
  }

  .w330 p:not(.status) {
    margin: 16px 0;
    text-align: center;
  }

  .stack {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 11px;
  }

  .lower {
    margin-top: 18px;
  }

  .pair {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: center;
    gap: 14px;
  }

  .w330 .hint {
    margin: 9px 0 14px;
    font-size: 14px;
  }

  .phone {
    width: 375px;
    max-width: 100%;
  }

  /* for the button that goes past the paper */
  .room {
    padding-top: 15px;
  }

  .phone-screen {
    width: 340px;
    max-width: 100%;
    padding: 26px 13px 34px;
  }

  /* as wide as the phone itself allows */
  @media (max-width: 480px) {
    .phone-screen {
      max-width: calc(100% + 20px);
      padding-inline: 9px;
    }
  }

  .phone-screen .games {
    margin-top: 18px;
  }

  .scroll {
    max-height: 240px;
    margin: 14px -8px 0;
    padding: 0 8px;
    overflow-y: auto;
  }

  .phone {
    width: 330px;
    max-width: 100%;
    height: 130px;
  }

  /* a phone as wide as its tile allows; --screen-h is the height of its screen */
  .phone-width {
    --screen-w: min(100vw - 66px, 390px);
    --screen-h: 797px;
    width: var(--screen-w);
  }

  .in-safari {
    --screen-h: 661px;
  }

  .side {
    width: 420px;
    max-width: 100%;
    min-height: 200px;
  }

  .seats {
    display: flex;
    justify-content: space-between;
    padding: 0 4px 16px;
  }

  .side .status {
    margin-top: 16px;
  }

  .drawings {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
    width: 318px;
    max-width: 100%;
  }

  .low-bar {
    display: grid;
    place-content: center;
  }
</style>
