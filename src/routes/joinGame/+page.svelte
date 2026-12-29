<script lang="ts">
  import Icon from "@iconify/svelte"
  import TimeAgo from "javascript-time-ago"
  import en from "javascript-time-ago/locale/en"
  import { onMount } from "svelte"

  import type { PageData } from "./$types"

  import { goto, invalidateAll, pushState, refreshAll } from "$app/navigation"
  import { page } from "$app/stores"
  import * as ApiClient from "$lib/api_client"
  import type { GameInfo, GameplayApiResponse } from "$lib/api_client"
  import LoadFailed from "$lib/components/LoadFailed.svelte"
  import PaperBack from "$lib/components/PaperBack.svelte"
  import PinInput from "$lib/components/PinInput.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulIconButton from "$lib/components/PlayfulIconButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import type { PublicGame } from "$lib/design/PublicGameTicket.svelte"
  import type { ListName } from "$lib/design/screens/Join.svelte"
  import { usesNewLook } from "$lib/new_look"

  // We use "en-US" because it's the default used by Date.now() in the server
  TimeAgo.addDefaultLocale(en)
  const timeAgo: TimeAgo = new TimeAgo("en-US")

  let error: string = ""
  let gameCode: string = ""
  let isJoining: boolean = false

  let expandJoinableGames: boolean = false
  let expandWatchableGames: boolean = false

  /** The games to list: all of them when expanded, otherwise the first 2. */
  function shownGames(games: GameInfo[], expanded: boolean): GameInfo[] {
    return expanded ? games : games.slice(0, 2)
  }

  /** How long ago a game was created, kept on one line. */
  function createdAgo(createdAt: number): string {
    return `${timeAgo.format(createdAt, "mini").replace(/ /g, "\u00a0")} ago`
  }

  /** What the new look says of a game to join. */
  function toJoin({ code, playerCount, createdAt }: GameInfo): PublicGame {
    return { code, state: `${playerCount} of 10 players`, facts: [createdAgo(createdAt)] }
  }

  /** What the new look says of a game to watch. */
  function toWatch({ code, playerCount, createdAt }: GameInfo): PublicGame {
    return {
      code,
      state: "In progress",
      facts: [`${playerCount} player${playerCount === 1 ? "" : "s"}`, createdAgo(createdAt)],
    }
  }

  // The whole list is a page of its own for the browser, so that going back closes it
  function openList(publicGames: ListName) {
    error = ""
    pushState("", { publicGames })
  }

  // The new look shows the page at once, and waits for the public games in their list only
  let publicGames: Awaited<PageData["response"]> | undefined
  let latestResponse: PageData["response"] | undefined
  $: if ($page.data.response !== latestResponse) showPublicGames($page.data.response)

  /** While the list is refreshed, the one before stays. */
  let isRefreshing: boolean = false

  async function showPublicGames(response: PageData["response"]) {
    latestResponse = response
    if (publicGames?.loadFailed) publicGames = undefined
    isRefreshing = publicGames !== undefined
    const games: Awaited<PageData["response"]> = await response
    // Unless the list was refreshed in the meantime: a newer answer is on its way
    if (response !== latestResponse) return
    publicGames = games
    isRefreshing = false
  }

  async function join(gameCode: string) {
    error = ""
    isJoining = true
    const response: GameplayApiResponse = await ApiClient.joinGame(gameCode)
    if (response.success) {
      await goto("/waitingRoom", { replaceState: true })
    }
    if (response.error !== undefined) {
      error = response.error.message
      isJoining = false
    }
  }

  onMount(() => {
    if ($page.data.gameCode !== undefined) {
      goto("/reconnect", { replaceState: true })
    }
  })
</script>

{#if usesNewLook()}
  <!-- With a game already, the page only leads to it -->
  {#if $page.data.gameCode === undefined}
    {#await import("$lib/design/screens/Join.svelte") then { default: Join }}
      <Join
        bind:code={gameCode}
        {error}
        isCodeHidden={$page.data.streamerModeEnabled === true}
        isLoadFailed={publicGames?.loadFailed}
        {isJoining}
        {isRefreshing}
        joinable={publicGames?.joinableGames.map(toJoin)}
        on:back={() => window.history.back()}
        on:create={() => goto("/createGame")}
        on:join={({ detail }) => join(detail)}
        on:open={({ detail }) => openList(detail)}
        on:refresh={() => refreshAll()}
        on:watch={({ detail }) => goto(`/watch/${detail}`)}
        openList={$page.state.publicGames}
        watchable={publicGames?.watchableGames.map(toWatch)}
      />
    {:catch}
      <LoadFailed />
    {/await}
  {/if}
  <!-- OLD LOOK -->
{:else if $page.data.gameCode === undefined}
  {#await $page.data.response}
    <div class="w-full h-full flex justify-center items-center">
      <PlayfulSpinner color="#fff" />
    </div>
  {:then { joinableGames: pageDataJoinableGames, watchableGames: pageDataWatchableGames, loadFailed }}
    <div
      class="w-full h-full flex flex-col md:flex-row justify-between md:items-center gap-6 md:gap-10 px-6 pb-8 md:px-16 md:py-4 overflow-y-auto"
      class:pt-20={!expandJoinableGames && !expandWatchableGames}
      class:pt-8={expandJoinableGames || expandWatchableGames}
    >
      {#if !expandJoinableGames && !expandWatchableGames}
        <div class="absolute top-0 left-0">
          <PlayfulIconButton
            aria-label="Back"
            extraClasses="w-10 h-[36px] m-4 aspect-square"
            icon="fa:arrow-left"
            on:click={() => window.history.back()}
            type="button"
          />
        </div>
        <form
          class="md:flex-1 w-full flex flex-col justify-center items-center gap-4 md:gap-10 p-6 md:px-10 md:py-8 bg-neutral-800 shadow-frame rounded-lg"
          on:submit|preventDefault
        >
          <span class="text-xl">Enter game code</span>
          <PinInput
            isEnabled={!isJoining}
            isMasked={$page.data.streamerModeEnabled === true}
            inactiveClass="bg-button-500 text-sh-yellow-500"
            activeClass="bg-sh-yellow-500 bg-opacity-70 text-sh-yellow-500 border-2 border-sh-yellow-500 border-opacity-70"
            bind:pin={gameCode}
          />
          {#if error.length > 0}
            <span class="text-[#B71C1C]">Error: {error}</span>
          {/if}
          <PlayfulButton
            enabled={gameCode.length === 6 && !isJoining}
            extraClasses="w-full"
            on:click={() => join(gameCode)}
            size="small"
            type="submit"
          >
            {#if !isJoining}
              Join
            {:else}
              Joining...
            {/if}
          </PlayfulButton>
        </form>
      {/if}
      <div class="md:flex-1 w-full h-full flex flex-col">
        <PaperBack
          classes="w-full"
          contentClasses="flex justify-center gap-6 px-10 py-2"
          backgroundColor="#FBB969"
        >
          <div class="relative z-10">
            <div
              class="pointer-events-none absolute w-full -z-[1] left-1/2 top-[calc(50%+.7px)] -translate-x-1/2 -translate-y-1/2"
              style="-webkit-text-stroke: black 3.2px;"
            >
              <h3 class="font-eskapade_fraktur text-3xl">Public games</h3>
            </div>
            <h3 class="font-eskapade_fraktur text-3xl text-white">Public games</h3>
          </div>
        </PaperBack>
        {#if !expandWatchableGames}
          <div
            class="flex-1 flex flex-col items-center gap-2 mt-4 px-3 pt-2 pb-3 bg-neutral-800 shadow-frame rounded-lg"
          >
            <div class="self-stretch flex justify-between">
              <span class="flex items-center gap-2">
                <Icon class="md:text-xl" icon="fa6-solid:gamepad" /> Join & play ({pageDataJoinableGames.length})
              </span>
              <PlayfulIconButton
                aria-label="Refresh"
                extraClasses="w-8 h-7"
                icon="fa:refresh"
                on:click={() => invalidateAll()}
              />
            </div>
            {#if pageDataJoinableGames.length === 0}
              <div class="my-auto flex flex-col items-center gap-3">
                {#if loadFailed}
                  <span>Couldn't load the public games, but&nbsp;you&nbsp;can:</span>
                {:else}
                  <span>No&nbsp;one's&nbsp;playing&nbsp;right&nbsp;now, but&nbsp;you&nbsp;can:</span
                  >
                {/if}
                <PlayfulButton size="extra-small" on:click={() => goto("/createGame")}
                  >Create a game</PlayfulButton
                >
              </div>
            {:else}
              <ul class="self-stretch flex-1 flex flex-col gap-2">
                {#each shownGames(pageDataJoinableGames, expandJoinableGames) as { createdAt, code, playerCount }}
                  <li
                    class="flex justify-around items-center py-1.5 bg-neutral-50/5 shadow-frame rounded-l-lg rounded-r-lg"
                  >
                    <div class="flex gap-1">
                      <div class="col-span-2 justify-self-center flex items-center gap-0.5">
                        {#each Array(6).fill("•") as hiddenDigit}
                          <span
                            class="w-5 rounded-sm md:rounded-md bg-button-500 text-sh-yellow-500 text-center text-lg px-1 md:py-0.5"
                          >
                            {hiddenDigit}
                          </span>
                        {/each}
                      </div>
                    </div>
                    <div class="hidden md:flex items-center md:pl-4 md:pr-1.5 text-nowrap">
                      {playerCount} player{playerCount === 1 ? "" : "s"}
                    </div>
                    <div class="hidden md:flex items-center md:pl-1.5 md:pr-4 text-nowrap">
                      {createdAgo(createdAt)}
                    </div>
                    <div class="md:hidden flex flex-col gap-1">
                      <span>
                        {playerCount} player{playerCount === 1 ? "" : "s"}
                      </span>
                      <span>
                        {createdAgo(createdAt)}
                      </span>
                    </div>
                    <PlayfulButton
                      enabled={!isJoining}
                      extraClasses="text-sm"
                      on:click={() => join(code)}
                      size="extra-small">Join</PlayfulButton
                    >
                  </li>
                {/each}
              </ul>
              {#if pageDataJoinableGames.length > 2}
                <PlayfulButton
                  size="extra-small"
                  on:click={() => {
                    expandWatchableGames = false
                    expandJoinableGames = !expandJoinableGames
                  }}
                >
                  {#if !expandJoinableGames}
                    See more
                  {:else}
                    See less
                  {/if}
                </PlayfulButton>
              {/if}
            {/if}
          </div>
        {/if}
        {#if !expandJoinableGames}
          <div
            class="flex-1 flex flex-col items-center gap-2 mt-5 px-3 pt-2 pb-3 bg-neutral-800 shadow-frame rounded-lg"
          >
            <div class="self-stretch flex justify-between">
              <span class="flex items-center gap-2">
                <Icon class="md:text-xl" icon="fa6-solid:eye" /> Watch ({pageDataWatchableGames.length})
              </span>
              <PlayfulIconButton
                aria-label="Refresh"
                extraClasses="w-8 h-7"
                icon="fa:refresh"
                on:click={() => invalidateAll()}
              />
            </div>
            {#if pageDataWatchableGames.length === 0}
              <div class="my-auto flex flex-col items-center gap-3">
                {#if loadFailed}
                  <span>Couldn't load the public games, but&nbsp;you&nbsp;can:</span>
                {:else}
                  <span>No&nbsp;one's&nbsp;playing&nbsp;right&nbsp;now, but&nbsp;you&nbsp;can:</span
                  >
                {/if}
                <PlayfulButton size="extra-small" on:click={() => goto("/createGame")}
                  >Create a game</PlayfulButton
                >
              </div>
            {:else}
              <ul class="self-stretch flex-1 flex flex-col gap-2">
                {#each shownGames(pageDataWatchableGames, expandWatchableGames) as { createdAt, code, playerCount }}
                  <li
                    class="flex justify-around items-center py-1.5 bg-neutral-50/5 shadow-frame rounded-l-lg rounded-r-lg"
                  >
                    <div class="flex gap-1">
                      <div class="col-span-2 justify-self-center flex items-center gap-0.5">
                        {#each code.split("") as digit}
                          <span
                            class="w-5 rounded-sm md:rounded-md bg-button-500 text-sh-yellow-500 text-center text-lg px-1 md:py-0.5"
                          >
                            {digit}
                          </span>
                        {/each}
                      </div>
                    </div>
                    <div class="hidden md:flex items-center md:pl-4 md:pr-1.5 text-nowrap">
                      {playerCount} player{playerCount === 1 ? "" : "s"}
                    </div>
                    <div class="hidden md:flex items-center md:pl-1.5 md:pr-4 text-nowrap">
                      {createdAgo(createdAt)}
                    </div>
                    <div class="md:hidden flex flex-col gap-1">
                      <span>
                        {playerCount} player{playerCount === 1 ? "" : "s"}
                      </span>
                      <span>
                        {createdAgo(createdAt)}
                      </span>
                    </div>
                    <PlayfulButton
                      enabled={!isJoining}
                      extraClasses="text-sm"
                      on:click={() => goto(`/watch/${code}`)}
                      size="extra-small"
                    >
                      Watch
                    </PlayfulButton>
                  </li>
                {/each}
              </ul>
              {#if pageDataWatchableGames.length > 2}
                <PlayfulButton
                  size="extra-small"
                  on:click={() => {
                    expandJoinableGames = false
                    expandWatchableGames = !expandWatchableGames
                  }}
                >
                  {#if !expandWatchableGames}
                    See more
                  {:else}
                    See less
                  {/if}
                </PlayfulButton>
              {/if}
            {/if}
          </div>
        {/if}
      </div>
    </div>
  {/await}
  <!-- END OF OLD LOOK -->
{/if}
