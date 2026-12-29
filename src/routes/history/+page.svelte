<script lang="ts">
  import Icon from "@iconify/svelte"
  import { onDestroy } from "svelte"

  import { goto, invalidateAll } from "$app/navigation"
  import { page } from "$app/stores"
  import * as ApiClient from "$lib/api_client"
  import type { GameInfo, GameInfoApiResponse, GameplayApiResponse } from "$lib/api_client"
  import { archiveKey, historyPath } from "$lib/archive"
  import { DARK_BUTTON } from "$lib/buttons"
  import { copyToClipboard } from "$lib/clipboard"
  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import LoadFailed from "$lib/components/LoadFailed.svelte"
  import PaperBack from "$lib/components/PaperBack.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulIconButton from "$lib/components/PlayfulIconButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import type { HistoryGame, HistoryList } from "$lib/design/screens/History.svelte"
  import { createHold, type Hold } from "$lib/hold"
  import { usesNewLook } from "$lib/new_look"
  import type { GameSubStatus } from "$lib/phase"
  import { PUBLIC_ICON } from "$lib/public_icon"
  import { createTimers, type Timers } from "$lib/timers"

  const isNewLook: boolean = usesNewLook()

  const timers: Timers = createTimers()

  const dateFormatter: Intl.DateTimeFormat = new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
  })
  let error: string = ""
  let errorAlertOpen: boolean = false
  let isJoining: boolean = false

  // In streamer mode, the game codes only show while a "reveal" button is held down
  let revealGameCode: boolean = false
  const revealHold: Hold = createHold((held: boolean) => (revealGameCode = held))
  onDestroy(() => revealHold.release())

  let copiedGameCode: string | undefined = undefined

  // Typed here because $page.data isn't: the phases below would go unchecked
  let games: Promise<GameInfoApiResponse>
  $: games = $page.data.response

  $: hideGameCode = $page.data.streamerModeEnabled && !revealGameCode

  function camelCaseToWords(s: string) {
    const result: string = s.replace(/([A-Z])/g, " $1")
    return result.charAt(0).toLowerCase() + result.slice(1).toLowerCase()
  }

  /** The team that won a finished game, undefined while it isn't over. */
  function getWinningTeam(subStatus: GameSubStatus | undefined): string | undefined {
    return subStatus?.split("gameEnded_")[1]
  }

  function isOngoing({
    archived,
    status,
    subStatus,
  }: Pick<GameInfo, "archived" | "status" | "subStatus">): boolean {
    return !archived && getWinningTeam(subStatus) === undefined && status !== "waiting"
  }

  /** What the new look says of a game. */
  function listed(game: GameInfo): HistoryGame {
    const winner: string | undefined = getWinningTeam(game.subStatus)
    return {
      code: game.code,
      createdAt: game.createdAt,
      facts: [
        `${game.playerCount} player${game.playerCount === 1 ? "" : "s"}`,
        dateFormatter.format(game.createdAt),
      ],
      result:
        winner !== undefined
          ? (`${winner} win` as HistoryGame["result"])
          : isOngoing(game)
          ? "ongoing"
          : game.archived
          ? "never finished"
          : "not started",
      phase: isOngoing(game) ? camelCaseToWords(game.status) : undefined,
      isPublic: game.visibility === "public",
      isArchived: game.archived === true,
    }
  }

  /** The games for the new look, or why they aren't there. */
  async function listAll(response: Promise<GameInfoApiResponse>): Promise<HistoryList> {
    let answer: GameInfoApiResponse
    try {
      answer = await response
    } catch {
      return { failure: "Couldn't reach the server.", games: [] }
    }
    if (answer.error !== undefined) {
      return { failure: `Couldn't load your games (${answer.error.status}).`, games: [] }
    }
    return { games: (answer.success ?? []).map(listed) }
  }

  function copyGameCode(gameCode: string) {
    copyToClipboard(gameCode, () => {
      copiedGameCode = gameCode
      timers.setTimeout(() => {
        copiedGameCode = undefined
      }, 2000)
    })
  }

  async function open(game: Pick<GameInfo, "archived" | "code" | "createdAt">) {
    if (game.archived) await goto(historyPath(archiveKey(game)))
    else await join(game.code)
  }

  async function join(code: string) {
    error = ""
    isJoining = true
    const response: GameplayApiResponse = await ApiClient.joinGame(code)
    if (response.success) {
      await goto("/waitingRoom")
    }
    if (response.error !== undefined) {
      errorAlertOpen = true
      error = response.error.message
      isJoining = false
    }
  }
</script>

{#if isNewLook}
  {#await import("$lib/design/screens/History.svelte") then { default: History }}
    <History
      bind:isErrorOpen={errorAlertOpen}
      copiedCode={copiedGameCode}
      {error}
      hasHiddenCodes={$page.data.streamerModeEnabled === true}
      {isJoining}
      isRevealed={revealGameCode}
      list={listAll(games)}
      on:back={() => window.history.back()}
      on:copy={({ detail }) => copyGameCode(detail)}
      on:create={() => goto("/createGame")}
      on:join={() => goto("/joinGame")}
      on:open={({ detail }) => open({ ...detail, archived: detail.isArchived })}
      on:retry={() => invalidateAll()}
      press={revealHold.press}
      release={revealHold.release}
    />
  {:catch}
    <LoadFailed />
  {/await}
  <!-- OLD LOOK -->
{:else}
  <div class="w-full h-full flex flex-col">
    <div class="relative p-4">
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
            <h3 class="font-eskapade_fraktur text-3xl">Game history</h3>
          </div>
          <h3 class="font-eskapade_fraktur text-3xl text-white">Game history</h3>
        </div>
      </PaperBack>
      <PlayfulIconButton
        aria-label="Back"
        extraClasses="h-8 !absolute top-6 left-6 px-2.5 py-2"
        icon="fa:arrow-left"
        on:click={() => window.history.back()}
      />
    </div>

    {#await games}
      <div class="flex-1 flex justify-center items-center">
        <PlayfulSpinner color="#fff" />
      </div>
    {:then response}
      {#if response.error !== undefined}
        <div class="flex-1 flex flex-col justify-center items-center gap-4 px-6 text-center">
          <span>Couldn't load your games ({response.error.status}).</span>
          <PlayfulButton on:click={() => invalidateAll()} size="small">Try again</PlayfulButton>
        </div>
      {:else if (response.success ?? []).length === 0}
        <div class="flex-1 flex justify-center items-center px-6 text-center">
          <span>You haven't played any games yet.</span>
        </div>
      {:else}
        <div class="flex-1 px-4 overflow-y-auto">
          <table class="w-full h-full table-auto md:text-base">
            <thead>
              <tr>
                <th>Game code</th>
                <th class="hidden md:table-cell">Players</th>
                <th>Status</th>
                <th class="hidden md:table-cell">Date</th>
              </tr>
            </thead>
            <tbody>
              {#each response.success ?? [] as { createdAt, code, playerCount, visibility, status, subStatus, archived }}
                <tr class="h-20 [&>*]:font-normal">
                  <td>
                    <div class="!hidden md:!flex gap-1 rounded-l-lg">
                      {#if visibility === "public"}
                        <div class="mr-2 p-2 bg-green-800 rounded-full">
                          <Icon icon={PUBLIC_ICON} />
                        </div>
                      {/if}
                      <div class="col-span-2 justify-self-center flex gap-0.5 md:gap-1">
                        {#each code.split("") as digit}
                          <span
                            class="w-5 md:w-7 rounded-sm md:rounded-md bg-button-500 text-sh-yellow-500 text-center text-lg px-1 md:px-2 md:py-0.5"
                          >
                            {#if !hideGameCode} {digit} {:else} •{/if}
                          </span>
                        {/each}
                      </div>
                      {#if !archived}
                        <div class="h-5 w-0.25 md:mx-2 bg-neutral-700" />
                        <PlayfulIconButton
                          aria-label="Copy the code"
                          colors={DARK_BUTTON}
                          extraClasses="w-8 h-7 md:w-9 md:h-8 aspect-square justify-self-end"
                          icon={copiedGameCode === code ? "fa:check" : "ion:copy"}
                          on:click={() => copyGameCode(code)}
                        />
                      {/if}
                      {#if $page.data.streamerModeEnabled === true}
                        <PlayfulIconButton
                          colors={DARK_BUTTON}
                          extraClasses="w-8 h-7 md:w-9 md:h-8 aspect-square justify-self-start"
                          icon="ion:eye-off-sharp"
                          on:mousedown={revealHold.press}
                          on:touchstart={revealHold.press}
                        />
                      {/if}
                    </div>
                    <div class="md:!hidden flex flex-col gap-1 rounded-l-lg">
                      <div class="col-span-2 justify-self-center flex gap-0.5 md:gap-1">
                        {#each code.split("") as digit}
                          <span
                            class="w-5 md:w-7 rounded-sm md:rounded-md bg-button-500 text-sh-yellow-500 text-center text-lg px-1 md:px-2 md:py-0.5"
                          >
                            {#if !hideGameCode} {digit} {:else} •{/if}
                          </span>
                        {/each}
                      </div>
                      <div class="flex gap-2">
                        {#if visibility === "public"}
                          <div class="justify-self-center p-1.5 bg-green-800 rounded-full">
                            <Icon icon={PUBLIC_ICON} />
                          </div>
                        {/if}
                        {#if !archived}
                          <PlayfulIconButton
                            aria-label="Copy the code"
                            colors={DARK_BUTTON}
                            extraClasses="w-8 h-7 md:w-9 md:h-8 aspect-square"
                            icon={copiedGameCode === code ? "fa:check" : "ion:copy"}
                            on:click={() => copyGameCode(code)}
                          />
                        {/if}
                        {#if $page.data.streamerModeEnabled === true}
                          <PlayfulIconButton
                            colors={DARK_BUTTON}
                            extraClasses="w-8 h-7 md:w-9 md:h-8 aspect-square"
                            icon="ion:eye-off-sharp"
                            on:mousedown={revealHold.press}
                            on:touchstart={revealHold.press}
                          />
                        {/if}
                      </div>
                    </div>
                  </td>
                  <td class="hidden md:table-cell">
                    <div>
                      {playerCount}
                    </div>
                  </td>
                  <td>
                    <div class="text-sm md:text-base">
                      <div
                        class="rounded px-2"
                        class:bg-neutral-500={status === "waiting" ||
                          (archived && getWinningTeam(subStatus) === undefined)}
                        class:bg-green-600={isOngoing({ archived, status, subStatus })}
                        class:bg-blue-liberal={getWinningTeam(subStatus) === "liberal"}
                        class:bg-red-fascist={getWinningTeam(subStatus) === "fascist"}
                      >
                        {#if getWinningTeam(subStatus) !== undefined}
                          {getWinningTeam(subStatus)} win
                        {:else if archived}
                          never finished
                        {:else if status !== "waiting"}
                          <span class="hidden md:inline">
                            ongoing:
                            <br />
                            {camelCaseToWords(status)}
                          </span>
                          <span class="md:hidden"> ongoing </span>
                        {:else}
                          not started
                        {/if}
                      </div>
                    </div>
                  </td>
                  <td class="hidden md:table-cell">
                    <div>
                      {dateFormatter.format(createdAt)}
                    </div>
                  </td>
                  <td>
                    <div class="rounded-r-lg">
                      <PlayfulButton
                        enabled={!isJoining}
                        extraClasses="text-sm"
                        on:click={() => open({ archived, code, createdAt })}
                        size="extra-small"
                      >
                        {isOngoing({ archived, status, subStatus }) ? "Rejoin" : "View"}
                      </PlayfulButton>
                    </div>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    {:catch}
      <div class="flex-1 flex flex-col justify-center items-center gap-4 px-6 text-center">
        <span>Couldn't reach the server.</span>
        <PlayfulButton on:click={() => invalidateAll()} size="small">Try again</PlayfulButton>
      </div>
    {/await}
  </div>

  <FloatingWindow bind:open={errorAlertOpen}>
    <div class="flex flex-col gap-3 px-10 py-7 shadow-frame bg-[#141414] rounded-lg">
      <span>
        An error occurred: {error}
      </span>

      <PlayfulButton on:click={() => (errorAlertOpen = false)} size="small">Close</PlayfulButton>
    </div>
  </FloatingWindow>
  <!-- END OF OLD LOOK -->
{/if}

<style lang="postcss">
  td {
    @apply h-full px-0 py-2;
  }

  td > div {
    @apply w-full h-full py-3 flex justify-center items-center bg-neutral-50/5 shadow-frame;
  }
</style>
