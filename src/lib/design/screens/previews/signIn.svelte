<script lang="ts">
  /**
   * What the window to sign in is made of: /design/signIn, and ?step=code. The real steps are in
   * components/SignIn.svelte, which needs the server.
   */
  import { page } from "$app/stores"
  import { DARK_BUTTON } from "$lib/buttons"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import GoogleButton from "$lib/components/GoogleButton.svelte"
  import PinInput from "$lib/components/PinInput.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulTextField from "$lib/components/PlayfulTextField.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
  import Screen from "$lib/design/screens/Screen.svelte"
  import SignInWindow from "$lib/design/screens/SignInWindow.svelte"

  let email: string = ""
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
    <AccountScreen title="Sign in to create a game">
      <PlayfulTextField bind:value={email} label="Email" type="email" />
      <svelte:fragment slot="buttons">
        <PlayfulButton enabled={email !== ""} type="submit">Sign in</PlayfulButton>
        <GoogleButton colors={DARK_BUTTON}>Continue with Google</GoogleButton>
      </svelte:fragment>
      <svelte:fragment slot="footer">
        <TextButton on:click={() => openPreview("signIn?step=code")}>
          Sign in with your phone number instead
        </TextButton>
      </svelte:fragment>
    </AccountScreen>
  {/if}
</SignInWindow>
