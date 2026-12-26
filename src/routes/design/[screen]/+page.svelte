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

  // [What the list says, its address]
  const SCREENS: [string, string][] = [
    ["Home", "home"],
    ["Home, signed out", "home?out"],
    ["Install app, on an iPhone", "install"],
    ["Sign in", "signIn"],
    ["Sign in: code", "signIn?step=code"],
    ["Join game", "join"],
    ["Create game", "create"],
    ["Nickname", "nickname"],
    ["How to play", "rules"],
    ["About this game", "rules?about"],
    ["My account", "account"],
    ["Game history", "history"],
    ["Waiting room, owner", "waitingRoom"],
    ["Waiting room, player", "waitingRoom?guest"],
    ["Intro", "intro"],
    ["You choose your Chancellor", `gameplay?${YOUR_MOVE}election_presidentChoosingChancellor`],
    [
      "The same, 10 players",
      `gameplay?players=10&team=fascist&fascist=3&${YOUR_MOVE}election_presidentChoosingChancellor`,
    ],
    ["Another player chooses", "gameplay?phase=election_presidentChoosingChancellor"],
    ["Vote", "gameplay?phase=election_voting"],
    ["Votes are shown", "gameplay?phase=election_votingEnded"],
    ["President discards", `gameplay?${YOUR_MOVE}legislativeSession_presidentDiscardingPolicy`],
    ["Veto", `gameplay?${YOUR_MOVE}legislativeSession_chancellorSeekingVeto`],
    ["Investigate", `gameplay?${YOUR_MOVE}presidentialPower_investigateLoyalty`],
    ["Membership card", "membership"],
    ["Choose the next President", `gameplay?${YOUR_MOVE}presidentialPower_callSpecialElection`],
    ["Execute", `gameplay?${YOUR_MOVE}presidentialPower_execution`],
    ["A player was executed", "gameplay?phase=presidentialPower_execution&done"],
    ["Game info", "gameInfo"],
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
