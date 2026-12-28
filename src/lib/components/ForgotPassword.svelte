<script lang="ts">
  import { type Auth, getAuth, sendPasswordResetEmail } from "firebase/auth"

  import { page } from "$app/stores"
  import { authErrorCode, signInErrorText } from "$lib/auth_errors"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulTextField from "$lib/components/PlayfulTextField.svelte"
  import PrivateText from "$lib/components/PrivateText.svelte"
  import { app } from "$lib/firebase"
  import { rememberPasswordReset } from "$lib/local_session"

  export let email: string
  /** Whether the new password can only be for that email. */
  export let isEmailFixed: boolean = false

  const auth: Auth = getAuth(app)

  let error: string = ""
  let isBusy: boolean = false
  let isSent: boolean = false

  async function sendResetLink() {
    error = ""
    isBusy = true
    try {
      await sendPasswordResetEmail(auth, email.trim())
      isSent = true
    } catch (e) {
      // Nobody has to know who has an account here
      if (authErrorCode(e) === "auth/user-not-found") {
        isSent = true
      } else {
        error = signInErrorText(e)
        console.error(e)
      }
    }
    if (isSent) rememberPasswordReset(email.trim())
    isBusy = false
  }
</script>

<AccountScreen {error} hasBack on:back title="Forgot password">
  {#if !isSent && isEmailFixed && $page.data.streamerModeEnabled === true}
    <p class="text-center">Email: <b><PrivateText text={email} /></b></p>
  {:else if !isSent}
    <PlayfulTextField
      autocomplete="email"
      bind:value={email}
      disabled={isEmailFixed}
      label="Email"
      on:input={() => (error = "")}
      type="email"
    />
  {:else}
    <p class="text-center" role="status">
      If this email has an account, a link is on its way. Check your spam folder too.
    </p>
  {/if}

  <svelte:fragment slot="buttons">
    {#if !isSent}
      <PlayfulButton
        enabled={email.trim().length > 0 && !isBusy}
        extraClasses="w-full"
        on:click={sendResetLink}
        type="submit"
      >
        Send reset link
      </PlayfulButton>
    {/if}
  </svelte:fragment>
</AccountScreen>
