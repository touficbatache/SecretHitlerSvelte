<script lang="ts">
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import { DARK_BUTTON } from "$lib/buttons"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"

  // An account with the player's email can belong to someone who typed that email by mistake. Its
  // phone number tells.

  export let error: string = ""
  export let isBusy: boolean = false
  export let phoneNumber: string
  /** The button at the top left, which sends "back". */
  export let hasBack: boolean = false

  const dispatch: EventDispatcher<{ no: null; yes: null }> = createEventDispatcher<{
    no: null
    yes: null
  }>()
</script>

<AccountScreen {error} {hasBack} isBackEnabled={!isBusy} on:back title="Is this your number?">
  <p class="text-center">
    This account also opens with a phone number ending in <b>{phoneNumber.slice(-2)}</b>. An old
    number of yours counts too.
  </p>

  <svelte:fragment slot="buttons">
    <PlayfulButton
      enabled={!isBusy}
      extraClasses="w-full"
      on:click={() => dispatch("yes")}
      size="small"
      type="button"
    >
      Yes, it's mine
    </PlayfulButton>
    <PlayfulButton
      colors={DARK_BUTTON}
      enabled={!isBusy}
      extraClasses="w-full"
      on:click={() => dispatch("no")}
      size="small"
      type="button"
    >
      No
    </PlayfulButton>

    <slot />
  </svelte:fragment>
</AccountScreen>
