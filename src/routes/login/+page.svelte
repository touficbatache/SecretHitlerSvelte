<script lang="ts">
  import { type Auth, getAuth, signInWithEmailAndPassword } from "firebase/auth"

  import { page } from "$app/stores"
  import { isValidEmail, MIN_PASSWORD_LENGTH } from "$lib/account"
  import { signInErrorText } from "$lib/auth_errors"
  import About from "$lib/components/About.svelte"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import ForgotPassword from "$lib/components/ForgotPassword.svelte"
  import GoogleSignIn from "$lib/components/GoogleSignIn.svelte"
  import InstallHint from "$lib/components/InstallHint.svelte"
  import PhoneSignIn from "$lib/components/PhoneSignIn.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulTextField from "$lib/components/PlayfulTextField.svelte"
  import QuestionLink from "$lib/components/QuestionLink.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import { app, createAccount } from "$lib/firebase"
  import { takeSignOutReason } from "$lib/sign_out_reason"

  const auth: Auth = getAuth(app)

  const signOutReason: string = takeSignOutReason()

  // All on the same address, which can hold the join link to go on to
  let step: "signIn" | "createAccount" | "forgotPassword" | "phone" = "signIn"
  let isAboutOpen: boolean = false
  let error: string = ""
  /** Signing in with the email, or creating the account. */
  let isBusy: boolean = false

  // Kept from one step to the other
  let email: string = ""
  let password: string = ""

  $: canSubmit = email.trim().length > 0 && password.length > 0 && !isBusy

  // Here too, because the installed app has a sign-in of its own: installing it later takes a
  // second one. But not to someone who opened a join link: the installed app would open without
  // their game. Nor over a text that explains something.
  $: canShowInstallHint = !$page.url.searchParams.has("next") && signOutReason === ""
  // The tip decides at first: any value here would replace its own
  let isInstallHintVisible: boolean | undefined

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

{#if step === "forgotPassword"}
  <ForgotPassword bind:email on:back={() => goTo("signIn")} />
{:else if step === "phone"}
  <PhoneSignIn on:back={() => goTo("signIn")} />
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
      <QuestionLink disabled={isBusy} on:click={() => goTo("signIn")} question="Have an account?"
        >Sign in</QuestionLink
      >
    </svelte:fragment>
  </AccountScreen>
{:else}
  {#if canShowInstallHint}
    <InstallHint bind:isVisible={isInstallHintVisible} />
  {/if}

  <AccountScreen
    {error}
    hasTipOnTop={canShowInstallHint && isInstallHintVisible === true}
    hasAbout
    logoOnPhones={signOutReason === ""}
    on:about={() => (isAboutOpen = true)}
    title="Sign in"
  >
    {#if signOutReason !== ""}
      <p class="text-center" role="status">{signOutReason}</p>
    {/if}
    <div class="flex flex-col gap-3">
      <PlayfulTextField
        autocomplete="email"
        bind:value={email}
        disabled={isBusy}
        label="Email"
        on:input={() => (error = "")}
        type="email"
      />
      <div class="flex flex-col">
        <PlayfulTextField
          autocomplete="current-password"
          bind:value={password}
          disabled={isBusy}
          label="Password"
          on:input={() => (error = "")}
          type="password"
        />
        <div class="-mb-1.5 flex justify-end">
          <TextButton disabled={isBusy} on:click={() => goTo("forgotPassword")}>
            Forgot password?
          </TextButton>
        </div>
      </div>
    </div>

    <svelte:fragment slot="buttons">
      <div class="flex flex-col">
        <PlayfulButton
          enabled={canSubmit}
          extraClasses="w-full"
          on:click={signIn}
          size="small"
          type="submit"
        >
          {isBusy ? "Signing in..." : "Sign in"}
        </PlayfulButton>
        <div class="-mb-2 pt-0.5">
          <QuestionLink
            disabled={isBusy}
            on:click={() => goTo("createAccount")}
            question="New here?">Create account</QuestionLink
          >
        </div>
        <p
          class="flex items-center gap-4 before:flex-1 before:h-px before:bg-current before:opacity-40 after:flex-1 after:h-px after:bg-current after:opacity-40"
        >
          or
        </p>
      </div>
      <GoogleSignIn {isBusy} on:error={({ detail }) => (error = detail)} />
    </svelte:fragment>

    <svelte:fragment slot="footer">
      <TextButton disabled={isBusy} on:click={() => goTo("phone")}>
        Sign in with your phone number instead
      </TextButton>
    </svelte:fragment>
  </AccountScreen>

  <About bind:open={isAboutOpen} />
{/if}
