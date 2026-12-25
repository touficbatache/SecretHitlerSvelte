<script lang="ts">
  import { type Auth, getAuth, signInWithEmailAndPassword } from "firebase/auth"
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import { isValidEmail, MIN_PASSWORD_LENGTH } from "$lib/account"
  import { signInErrorText } from "$lib/auth_errors"
  import { DARK_BUTTON } from "$lib/buttons"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import ForgotPassword from "$lib/components/ForgotPassword.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulTextField from "$lib/components/PlayfulTextField.svelte"
  import QuestionLink from "$lib/components/QuestionLink.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import { app, createAccount } from "$lib/firebase"

  // "phone" when the player would rather sign in with their phone number
  const dispatch: EventDispatcher<{ back: null; phone: null }> = createEventDispatcher<{
    back: null
    phone: null
  }>()

  const auth: Auth = getAuth(app)

  let step: "signIn" | "createAccount" | "forgotPassword" = "signIn"
  let error: string = ""
  let isBusy: boolean = false

  let email: string = ""
  let password: string = ""

  $: canSubmit = email.trim().length > 0 && password.length > 0 && !isBusy

  function goTo(newStep: typeof step) {
    error = ""
    step = newStep
  }

  /** The auth change listener does the rest once the player is signed in (see firebase.ts). */
  async function signInWith(request: () => Promise<unknown>) {
    error = ""
    isBusy = true
    try {
      await request()
    } catch (e) {
      error = signInErrorText(e)
      console.error(e)
      isBusy = false
    }
  }

  function signIn() {
    signInWith(() => signInWithEmailAndPassword(auth, email.trim(), password))
  }

  function submitNewAccount() {
    if (!isValidEmail(email)) {
      error = "Enter a valid email."
    } else if (password.length < MIN_PASSWORD_LENGTH) {
      error = "Choose a longer password."
    } else {
      signInWith(() => createAccount(email.trim(), password))
    }
  }
</script>

{#if step === "signIn"}
  <AccountScreen {error} title="Sign in with email">
    <div class="flex flex-col gap-4">
      <PlayfulTextField
        autocomplete="email"
        bind:value={email}
        disabled={isBusy}
        label="Email"
        on:input={() => (error = "")}
        type="email"
      />
      <PlayfulTextField
        autocomplete="current-password"
        bind:value={password}
        disabled={isBusy}
        label="Password"
        on:input={() => (error = "")}
        type="password"
      />
    </div>

    <svelte:fragment slot="buttons">
      <PlayfulButton enabled={canSubmit} extraClasses="w-full" on:click={signIn} type="submit">
        {isBusy ? "Signing in..." : "Sign in"}
      </PlayfulButton>
      <div class="flex flex-col">
        <TextButton disabled={isBusy} on:click={() => goTo("forgotPassword")}>
          Forgot password?
        </TextButton>
        <QuestionLink disabled={isBusy} on:click={() => goTo("createAccount")} question="New here?"
          >Create account</QuestionLink
        >
      </div>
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
{:else if step === "createAccount"}
  <AccountScreen {error} title="Create an account">
    <div class="flex flex-col gap-4">
      <PlayfulTextField
        autocomplete="email"
        bind:value={email}
        disabled={isBusy}
        label="Email"
        on:input={() => (error = "")}
        type="email"
      />
      <div class="flex flex-col gap-1">
        <PlayfulTextField
          autocomplete="new-password"
          bind:value={password}
          disabled={isBusy}
          label="Password"
          on:input={() => (error = "")}
          type="password"
        />
        <span class="px-4 text-sm opacity-80">At least {MIN_PASSWORD_LENGTH} characters</span>
      </div>
    </div>

    <svelte:fragment slot="buttons">
      <PlayfulButton
        enabled={canSubmit}
        extraClasses="w-full"
        on:click={submitNewAccount}
        type="submit"
      >
        {isBusy ? "Creating..." : "Create account"}
      </PlayfulButton>
      <div class="flex flex-col">
        <QuestionLink
          disabled={isBusy}
          on:click={() => goTo("signIn")}
          question="Already have an account?">Sign in</QuestionLink
        >
        <QuestionLink
          disabled={isBusy}
          on:click={() => dispatch("phone")}
          question="Have an old account?">Sign in with your phone number</QuestionLink
        >
      </div>
    </svelte:fragment>
  </AccountScreen>
{:else}
  <ForgotPassword bind:email on:back={() => goTo("signIn")} />
{/if}
