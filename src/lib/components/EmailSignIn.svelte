<script lang="ts">
  import { type Auth, getAuth, signInWithEmailAndPassword } from "firebase/auth"
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import { signInErrorText } from "$lib/auth_errors"
  import { DARK_BUTTON } from "$lib/buttons"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import ForgotPassword from "$lib/components/ForgotPassword.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulTextField from "$lib/components/PlayfulTextField.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import { app } from "$lib/firebase"

  const dispatch: EventDispatcher<{ back: null }> = createEventDispatcher<{ back: null }>()

  const auth: Auth = getAuth(app)

  let step: "signIn" | "forgotPassword" = "signIn"
  let error: string = ""
  let isBusy: boolean = false

  let email: string = ""
  let password: string = ""

  function goTo(newStep: typeof step) {
    error = ""
    step = newStep
  }

  async function signIn() {
    error = ""
    isBusy = true
    try {
      // The auth change listener does the rest (see firebase.ts)
      await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch (e) {
      error = signInErrorText(e)
      console.error(e)
      isBusy = false
    }
  }
</script>

{#if step === "signIn"}
  <AccountScreen {error} title="Sign in with email">
    <div class="flex flex-col gap-4">
      <PlayfulTextField
        autocomplete="email"
        bind:value={email}
        label="Email"
        on:input={() => (error = "")}
        type="email"
      />
      <PlayfulTextField
        autocomplete="current-password"
        bind:value={password}
        label="Password"
        on:input={() => (error = "")}
        type="password"
      />
    </div>

    <svelte:fragment slot="buttons">
      <PlayfulButton
        enabled={email.trim().length > 0 && password.length > 0 && !isBusy}
        extraClasses="w-full"
        on:click={signIn}
        type="submit"
      >
        {isBusy ? "Signing in..." : "Sign in"}
      </PlayfulButton>
      <TextButton on:click={() => goTo("forgotPassword")}>Forgot password?</TextButton>
      <PlayfulButton
        colors={DARK_BUTTON}
        extraClasses="w-full"
        on:click={() => dispatch("back")}
        type="button"
      >
        Back
      </PlayfulButton>
    </svelte:fragment>
  </AccountScreen>
{:else}
  <ForgotPassword bind:email on:back={() => goTo("signIn")} />
{/if}
