<script lang="ts">
  /**
   * /design/signIn: the real form, which really signs in. ?step=code: what it is made of for the
   * code, since that step needs a phone number first.
   */
  import { page } from "$app/stores"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import PinInput from "$lib/components/PinInput.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import SignIn from "$lib/components/SignIn.svelte"
  import { readConfig } from "$lib/config"
  import { openPreview } from "$lib/design/screens/previews/open"
  import Screen from "$lib/design/screens/Screen.svelte"
  import SignInWindow from "$lib/design/screens/SignInWindow.svelte"
  import { initializeFirebase } from "$lib/firebase"

  // The other previews do without it
  initializeFirebase(readConfig())

  let pin: string = "281"
</script>

<Screen />
<SignInWindow label="Sign in" on:close={() => openPreview("home?out")}>
  {#if $page.url.searchParams.get("step") === "code"}
    <AccountScreen
      hasBack
      on:back={() => openPreview("signIn")}
      title="Enter OTP for +1 555 010 0199"
    >
      <PinInput activeClass="" inactiveClass="" bind:pin />
      <svelte:fragment slot="buttons">
        <PlayfulButton enabled={pin.length === 6} type="submit">Sign in</PlayfulButton>
      </svelte:fragment>
    </AccountScreen>
  {:else}
    <SignIn title="Sign in to create a game" />
  {/if}
</SignInWindow>
