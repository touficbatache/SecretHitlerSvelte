<script lang="ts">
  /**
   * The screens of the new look with made-up players, to try them without an account or a game:
   * /design/home shows screens/previews/home.svelte, and /design/all lists them.
   */
  import type { ComponentType } from "svelte"

  import { page } from "$app/stores"
  import Screen from "$lib/design/screens/Screen.svelte"

  const PREVIEWS: Record<string, () => Promise<unknown>> = import.meta.glob(
    "$lib/design/screens/previews/*.svelte",
  )

  const nameOf: (path: string) => string = (path) =>
    path.split("/").at(-1)?.replace(".svelte", "") ?? ""

  const YOUR_MOVE: string = "me=president&president=me&phase="
  const SESSION: string = "phase=legislativeSession_"

  // [What the list says, its address]
  const SCREENS: [string, string][] = [
    ["Loading", "loading"],
    ["Home", "home"],
    ["Home, signed out", "home?out"],
    ["Install app, on an iPhone", "install"],
    ["Sign in", "signIn"],
    ["Sign in: code", "signIn?step=code"],
    ["Join game", "join"],
    ["Join game, no public games", "join?games=none"],
    ["Join game, public games not loaded", "join?games=failed"],
    ["Page that couldn't load", "loadFailed"],
    ["Create game", "create"],
    ["Join link, already in a game", "notice"],
    ["Join link, couldn't join", "notice?failed"],
    ["Play again, couldn't join", "notice?failed=next"],
    ["Join link, wrong", "notice?nothing"],
    ["Old game that can't be opened", "notice?nothing=game"],
    ["Game that isn't open to spectators", "notice?nothing=watch"],
    ["Joining game", "waiting"],
    ["Joining the next game", "waiting?text=next"],
    ["Reconnecting", "waiting?text=reconnect"],
    ["Opening an old game", "waiting?text=none"],
    ["Nickname", "nickname"],
    ["How to play", "rules"],
    ["About this game", "rules?about"],
    ["My profile", "profile"],
    ["Account settings", "account"],
    ["Game history", "history"],
    ["Waiting room, owner", "waitingRoom"],
    ["Waiting room, player", "waitingRoom?guest"],
    ["Waiting room, player, too few players", "waitingRoom?guest&players=3"],
    ["Intro", "intro"],
    ["You choose your Chancellor", `gameplay?${YOUR_MOVE}election_presidentChoosingChancellor`],
    [
      "The same, 10 players",
      `gameplay?players=10&team=fascist&fascist=3&${YOUR_MOVE}election_presidentChoosingChancellor`,
    ],
    ["Another player chooses", "gameplay?phase=election_presidentChoosingChancellor"],
    ["Vote", "gameplay?phase=election_voting"],
    ["Votes are shown", "gameplay?phase=election_votingEnded"],
    ["Reactions", "table?react"],
    ["Reactions of everybody, 10 players", "table?players=10&react=all"],
    ["Reactions during a vote", "gameplay?phase=election_voting&react"],
    ["Reactions during a vote, 10 players", "gameplay?players=10&phase=election_voting&react=all"],
    ["Reactions between the boards", `gameplay?${SESSION}presidentDiscardingPolicy&react`],
    ["You draw", `gameplay?me=president&${SESSION}presidentDiscardingPolicy`],
    ["Others draw", `gameplay?${SESSION}presidentDiscardingPolicy`],
    ["You are the Chancellor", `gameplay?me=chancellor&${SESSION}chancellorDiscardingPolicy`],
    [
      "The same, with veto power",
      `gameplay?me=chancellor&fascist=5&${SESSION}chancellorDiscardingPolicy`,
    ],
    ["Others enact", `gameplay?${SESSION}chancellorDiscardingPolicy`],
    ["A policy was enacted", `gameplay?fails=0&${SESSION}sessionEndedWithPolicyEnactment`],
    ["Veto, you answer", `gameplay?me=president&fascist=5&${SESSION}chancellorSeekingVeto`],
    ["Veto, others", `gameplay?fascist=5&${SESSION}chancellorSeekingVeto`],
    ["The veto was accepted", `gameplay?fascist=5&${SESSION}sessionEndedWithVeto`],
    ["Investigate", `gameplay?${YOUR_MOVE}presidentialPower_investigateLoyalty`],
    ["Another player investigates", "gameplay?phase=presidentialPower_investigateLoyalty"],
    ["Membership card, fascist", "membership"],
    ["Membership card, liberal", "membership?team=liberal"],
    ["Membership card, others", "gameplay?phase=presidentialPower_investigateLoyalty&used"],
    ["Peek at the next policies", `gameplay?${YOUR_MOVE}presidentialPower_policyPeek&used`],
    ["Others peek", "gameplay?phase=presidentialPower_policyPeek"],
    ["Choose the next President", `gameplay?${YOUR_MOVE}presidentialPower_callSpecialElection`],
    ["The next President was chosen", "gameplay?phase=presidentialPower_callSpecialElection&done"],
    ["Execute", `gameplay?${YOUR_MOVE}presidentialPower_execution`],
    ["A player was executed", "gameplay?phase=presidentialPower_execution&done"],
    ["You were executed", "executed"],
    ["Game info", "gameInfo"],
    ["After the game", "table?phase=over"],
    ["Liberals won", "ending"],
    ["Fascists won", "ending?team=fascist"],
  ]

  $: load = Object.entries(PREVIEWS).find(([path]) => nameOf(path) === $page.params.screen)?.[1] as
    | (() => Promise<{ default: ComponentType }>)
    | undefined
</script>

<svelte:head>
  <title>New look: {$page.params.screen}</title>
  <meta content="noindex" name="robots" />
</svelte:head>

{#if load !== undefined}
  {#await load() then { default: Preview }}
    <Preview />
  {/await}
{:else}
  <Screen>
    <nav class="flex flex-col gap-4 p-6">
      {#each SCREENS as [name, address]}
        <a class="text-lg font-bold text-white underline" href="/design/{address}">{name}</a>
      {/each}
    </nav>
  </Screen>
{/if}
