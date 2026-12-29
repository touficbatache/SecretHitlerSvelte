<script lang="ts">
  import { onMount } from "svelte"

  import { goto } from "$app/navigation"
  import { page } from "$app/stores"
  import * as ApiClient from "$lib/api_client"
  import type { GameplayApiResponse } from "$lib/api_client"
  import { DARK_BUTTON } from "$lib/buttons"
  import ElevatedText from "$lib/components/ElevatedText.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import Notice from "$lib/design/screens/Notice.svelte"
  import Waiting from "$lib/design/screens/Waiting.svelte"
  import { usesNewLook } from "$lib/new_look"
  import { createTimers, type Timers } from "$lib/timers"

  // Opened by a link to a game (see join_link.ts). Every way out replaces this page's address:
  // the game code in it mustn't stay on a streamer's screen.

  const timers: Timers = createTimers()

  const code: string | undefined = $page.data.codeToJoin

  let state: "waiting" | "asking" | "joining" | "failed" = "waiting"
  let failure: string = ""

  // A player without a nickname is asked for one first (see +layout.svelte): the other players
  // need a name to show
  $: hasNickname = $page.data.user?.name !== undefined

  let isMounted: boolean = false
  onMount(() => {
    isMounted = true
  })

  // Starts as soon as the player has a name, once per visit: the page's data changes again when
  // the game is joined
  let hasStarted: boolean = false
  $: if (isMounted && code !== undefined && hasNickname && !hasStarted) {
    hasStarted = true
    start(code)
  }

  function start(code: string) {
    if ($page.data.gameCode === undefined) {
      join(code)
    } else if ($page.data.gameCode === code) {
      enterCurrentGame()
    } else {
      state = "asking"
    }
  }

  async function join(code: string) {
    state = "joining"
    const response: GameplayApiResponse = await ApiClient.joinGame(code)
    if (response.error !== undefined) {
      failure = response.error.message
      state = "failed"
    } else if (timers.isAlive()) {
      await enterCurrentGame()
    }
  }

  /** From the waiting room, the layout moves the player on to the game's current page. */
  function enterCurrentGame(): Promise<void> {
    return goto("/waitingRoom", { replaceState: true })
  }

  function goHome() {
    goto("/", { replaceState: true })
  }
</script>

{#if usesNewLook()}
  {#if code === undefined}
    <Notice
      drawing="nothing-here"
      main="Home"
      on:main={goHome}
      text="Ask for it again, or for the code."
      title="This link doesn't lead to a game."
    />
  {:else if state === "asking"}
    <Notice
      drawing="question"
      main="Join"
      on:main={() => join(code)}
      on:other={enterCurrentGame}
      other="Stay"
      text="Leave your current game for now and join this one?"
      title="You're already in a game."
    />
  {:else if state === "joining"}
    <Waiting text="Joining game..." />
  {:else if state === "failed"}
    <Notice
      drawing="couldnt-join"
      main="Try again"
      on:main={() => join(code)}
      on:other={goHome}
      other="Home"
      text={failure}
      title="Couldn't join the game:"
    />
  {/if}
  <!-- OLD LOOK -->
{:else}
  <div
    class="w-full h-full flex flex-col justify-center items-center gap-5 px-6 text-center text-lg md:text-xl"
  >
    {#if code === undefined}
      <span role="alert">This link doesn't lead to a game. Ask for it again, or for the code.</span>
      <PlayfulButton on:click={goHome} size="small">Home</PlayfulButton>
    {:else if state === "asking"}
      <span>You're already in a game.</span>
      <span>Leave your current game for now and join this one?</span>
      <div class="flex gap-4">
        <PlayfulButton colors={DARK_BUTTON} on:click={enterCurrentGame} size="small">
          Stay
        </PlayfulButton>
        <PlayfulButton on:click={() => join(code)} size="small">Join</PlayfulButton>
      </div>
    {:else if state === "joining"}
      <PlayfulSpinner color="#fff" />

      <ElevatedText class="text-xl md:text-2xl" weight="extrabold">Joining game...</ElevatedText>
    {:else if state === "failed"}
      <span role="alert">Couldn't join the game: {failure}</span>
      <div class="flex gap-4">
        <PlayfulButton on:click={goHome} size="small">Home</PlayfulButton>
        <PlayfulButton on:click={() => join(code)} size="small">Try again</PlayfulButton>
      </div>
    {/if}
  </div>
  <!-- END OF OLD LOOK -->
{/if}
