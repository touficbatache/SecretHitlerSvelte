<script lang="ts">
  import {
    type Auth,
    getAuth,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
  } from "firebase/auth"
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import { authErrorCode, signInErrorText } from "$lib/auth_errors"
  import { DARK_BUTTON } from "$lib/buttons"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulTextField from "$lib/components/PlayfulTextField.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import { app } from "$lib/firebase"

  const dispatch: EventDispatcher<{ back: null }> = createEventDispatcher<{ back: null }>()

  const auth: Auth = getAuth(app)

  let step: "signIn" | "forgotPassword" | "resetSent" = "signIn"
  let error: string = ""
  let isBusy: boolean = false

  let email: string = ""
  let password: string = ""

  $: hasEmail = email.trim().length > 0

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

  async function sendResetLink() {
    error = ""
    isBusy = true
    try {
      await sendPasswordResetEmail(auth, email.trim())
      goTo("resetSent")
    } catch (e) {
      // Nobody has to know who has an account here
      if (authErrorCode(e) === "auth/user-not-found") {
        goTo("resetSent")
      } else {
        error = signInErrorText(e)
        console.error(e)
      }
    }
    isBusy = false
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
        enabled={hasEmail && password.length > 0 && !isBusy}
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
  <AccountScreen {error} title="Forgot password">
    {#if step === "forgotPassword"}
      <PlayfulTextField
        autocomplete="email"
        bind:value={email}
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
      {#if step === "forgotPassword"}
        <PlayfulButton
          enabled={hasEmail && !isBusy}
          extraClasses="w-full"
          on:click={sendResetLink}
          type="submit"
        >
          Send reset link
        </PlayfulButton>
      {/if}
      <PlayfulButton
        colors={DARK_BUTTON}
        extraClasses="w-full"
        on:click={() => goTo("signIn")}
        type="button"
      >
        Back
      </PlayfulButton>
    </svelte:fragment>
  </AccountScreen>
{/if}
