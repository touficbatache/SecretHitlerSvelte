<script lang="ts">
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import { goto } from "$app/navigation"
  import * as ApiClient from "$lib/api_client"
  import type { GameInfo, GameplayApiResponse } from "$lib/api_client"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import { createTimers, type Timers } from "$lib/timers"

  // Before a change of the player's email or password, which can sign out the device they play on.
  // It is only a warning: they may have abandoned the game.

  export let change: "email" | "password" = "email"
  export let game: GameInfo

  const dispatch: EventDispatcher<{ skip: null }> = createEventDispatcher<{ skip: null }>()

  const timers: Timers = createTimers()

  let error: string = ""
  let isBusy: boolean = false

  async function backToGame() {
    error = ""
    isBusy = true
    const response: GameplayApiResponse = await ApiClient.joinGame(game.code)
    if (response.error !== undefined) {
      error = response.error.message
      isBusy = false
    } else if (timers.isAlive()) {
      // From there, the layout moves the player on to the game's current page
      await goto("/waitingRoom", { replaceState: true })
    }
  }
</script>

<AccountScreen {error} title="You're in a game">
  <p class="text-center">
    Finish it first: changing your {change} now can sign out the device you play on.
  </p>

  <svelte:fragment slot="buttons">
    <PlayfulButton
      enabled={!isBusy}
      extraClasses="w-full"
      on:click={backToGame}
      size="small"
      type="submit"
    >
      Back to your game
    </PlayfulButton>
    <TextButton disabled={isBusy} on:click={() => dispatch("skip")}>
      I'm not playing it any more
    </TextButton>
  </svelte:fragment>
</AccountScreen>
