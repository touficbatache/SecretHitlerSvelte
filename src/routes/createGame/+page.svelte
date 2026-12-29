<script lang="ts">
  import { onMount } from "svelte"

  import { goto } from "$app/navigation"
  import { page } from "$app/stores"
  import * as ApiClient from "$lib/api_client"
  import type { GameplayApiResponse } from "$lib/api_client"
  import ElevatedText from "$lib/components/ElevatedText.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulIconButton from "$lib/components/PlayfulIconButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import { usesNewLook } from "$lib/new_look"
  import { createTimers, type Timers } from "$lib/timers"

  const timers: Timers = createTimers()

  /** Why the game couldn't be created, if it couldn't. */
  let failure: string | undefined

  // A player without a nickname is asked for one first (see +layout.svelte): a game can't be
  // created for a player without a name
  $: hasNickname = $page.data.user?.name !== undefined

  let isMounted: boolean = false
  onMount(() => {
    isMounted = true
  })

  // Starts as soon as the player has a name, once per visit: the page's data changes again when
  // the game is created
  let hasStarted: boolean = false
  $: if (isMounted && hasNickname && !hasStarted) {
    hasStarted = true
    start()
  }

  function start() {
    if ($page.data.gameCode === undefined) {
      createGame()
    } else {
      goto("/reconnect", { replaceState: true })
    }
  }

  async function createGame() {
    failure = undefined
    try {
      const response: GameplayApiResponse = await ApiClient.newGame()
      if (response.error !== undefined) {
        failure = response.error.message
      } else if (timers.isAlive()) {
        await goto("/waitingRoom", { replaceState: true })
      }
    } catch (error) {
      console.error(error)
      failure = "Something went wrong"
    }
  }
</script>

{#if usesNewLook()}
  {#if failure !== undefined || (hasNickname && $page.data.gameCode === undefined)}
    {#await import("$lib/design/screens/Creating.svelte") then { default: Creating }}
      <Creating {failure} on:back={() => goto("/", { replaceState: true })} on:retry={createGame} />
    {/await}
  {/if}
  <!-- OLD LOOK -->
{:else if failure !== undefined}
  <div class="w-full h-full flex flex-col justify-center items-center gap-5 px-6 text-center">
    <div class="absolute top-0 left-0">
      <PlayfulIconButton
        aria-label="Back"
        extraClasses="w-10 h-[36px] m-4 aspect-square"
        icon="fa:arrow-left"
        on:click={() => goto("/", { replaceState: true })}
        type="button"
      />
    </div>
    <span role="alert">Couldn't create the game: {failure}</span>
    <PlayfulButton on:click={createGame} size="small">Try again</PlayfulButton>
  </div>
{:else if hasNickname && $page.data.gameCode === undefined}
  <div class="w-full h-full flex flex-col justify-center items-center gap-5 px-6">
    <PlayfulSpinner color="#fff" />

    <ElevatedText class="text-xl md:text-2xl" weight="extrabold">Creating game...</ElevatedText>
  </div>
  <!-- END OF OLD LOOK -->
{/if}
