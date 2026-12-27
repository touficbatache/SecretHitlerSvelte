<script lang="ts">
  /**
   * What the screens about the player's account are made of: /design/account, and ?step=code,
   * ?step=checking or ?step=merge.
   */
  import { DARK_BUTTON } from "$lib/buttons"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import GoogleButton from "$lib/components/GoogleButton.svelte"
  import PinInput from "$lib/components/PinInput.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
  import Screen from "$lib/design/screens/Screen.svelte"
  import SignInWindow from "$lib/design/screens/SignInWindow.svelte"

  const step: string | null = new URLSearchParams(window.location.search).get("step")

  let pin: string = "281"
</script>

<Screen />
<SignInWindow label="My account" on:close={() => openPreview("home")}>
  {#if step === "code"}
    <AccountScreen
      error="Wrong code. Try again."
      hasBack
      on:back={() => openPreview("home")}
      title="Enter OTP for +1 555 010 0199"
    >
      <PinInput activeClass="" inactiveClass="" bind:pin />
      <svelte:fragment slot="buttons">
        <PlayfulButton enabled={pin.length === 6} extraClasses="w-full" type="submit"
          >Sign in</PlayfulButton
        >
      </svelte:fragment>
    </AccountScreen>
  {:else if step === "checking"}
    <AccountScreen title="Checking your email...">
      <div class="flex justify-center py-4"><PlayfulSpinner color="#fff" /></div>
    </AccountScreen>
  {:else if step === "merge"}
    <AccountScreen title="Put your two accounts together?">
      <div class="flex flex-col gap-3 text-center">
        <p class="[overflow-wrap:anywhere]">The games of <b>phishman@example.com</b> come here.</p>
      </div>
      <svelte:fragment slot="buttons">
        <PlayfulButton size="small" type="submit">Put them together</PlayfulButton>
        <TextButton on:click={() => openPreview("home")}>Cancel</TextButton>
      </svelte:fragment>
    </AccountScreen>
  {:else}
    <AccountScreen title="My account">
      <div class="flex flex-col gap-3 text-center [overflow-wrap:anywhere]">
        <p>Email: <b>vivi@example.com</b></p>
        <p>Phone: <b>+1 555 010 0199</b></p>
        <p role="status" />
      </div>
      <svelte:fragment slot="buttons">
        <GoogleButton>Add Google</GoogleButton>
        <PlayfulButton colors={DARK_BUTTON} size="small" type="button">Change email</PlayfulButton>
        <PlayfulButton colors={DARK_BUTTON} size="small" type="button">Reset password</PlayfulButton
        >
      </svelte:fragment>
    </AccountScreen>
  {/if}
</SignInWindow>
