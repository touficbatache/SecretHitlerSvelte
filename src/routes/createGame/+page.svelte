<script lang="ts">
  import { onMount } from "svelte"

  import { goto } from "$app/navigation"
  import { page } from "$app/stores"
  import * as ApiClient from "$lib/api_client"
  import ElevatedText from "$lib/components/ElevatedText.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import { createTimers, type Timers } from "$lib/timers"

  const timers: Timers = createTimers()

  // A player without a nickname is asked for one first (see +layout.svelte), and saving it
  // reloads the page: a game can't be created for a player without a name
  const hasNickname: boolean = $page.data.user?.name !== undefined

  onMount(() => {
    if (!hasNickname) return

    if ($page.data.gameCode === undefined) {
      timers.setTimeout(async () => {
        const success: boolean = await ApiClient.newGame()
        if (success && timers.isAlive()) {
          await goto("/waitingRoom", { replaceState: true })
        }
      }, 1000)
    } else {
      goto("/reconnect", { replaceState: true })
    }
  })
</script>

{#if hasNickname && $page.data.gameCode === undefined}
  <div class="w-full h-full flex flex-col justify-center items-center gap-5 px-6">
    <PlayfulSpinner color="#fff" />

    <ElevatedText class="text-xl md:text-2xl" weight="extrabold">Creating game...</ElevatedText>
  </div>
{/if}
