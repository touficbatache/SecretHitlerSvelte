<script lang="ts">
  import { onMount } from "svelte"

  import { goto } from "$app/navigation"
  import { page } from "$app/stores"
  import * as ApiClient from "$lib/api_client"
  import ElevatedText from "$lib/components/ElevatedText.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import { createTimers, type Timers } from "$lib/timers"

  const timers: Timers = createTimers()

  let hasFailed: boolean = false

  function createGame() {
    hasFailed = false
    timers.setTimeout(async () => {
      try {
        if (!(await ApiClient.newGame())) {
          hasFailed = true
        } else if (timers.isAlive()) {
          await goto("/waitingRoom", { replaceState: true })
        }
      } catch (error) {
        console.error(error)
        hasFailed = true
      }
    }, 1000)
  }

  onMount(() => {
    if ($page.data.gameCode === undefined) {
      createGame()
    } else {
      goto("/reconnect", { replaceState: true })
    }
  })
</script>

{#if hasFailed}
  <div class="w-full h-full flex flex-col justify-center items-center gap-5 px-6 text-center">
    <span role="alert">Couldn't create the game.</span>
    <div class="flex gap-4">
      <PlayfulButton on:click={() => goto("/", { replaceState: true })} size="small">
        Back
      </PlayfulButton>
      <PlayfulButton on:click={createGame} size="small">Try again</PlayfulButton>
    </div>
  </div>
{:else if $page.data.gameCode === undefined}
  <div class="w-full h-full flex flex-col justify-center items-center gap-5 px-6">
    <PlayfulSpinner color="#fff" />

    <ElevatedText class="text-xl md:text-2xl" weight="extrabold">Creating game...</ElevatedText>
  </div>
{/if}
