<script lang="ts">
  import { onMount } from "svelte"

  import { page } from "$app/stores"
  import { authErrorCode, signInErrorText } from "$lib/auth_errors"
  import { DARK_BUTTON } from "$lib/buttons"
  import { copyToClipboard } from "$lib/clipboard"
  import About from "$lib/components/About.svelte"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import EmailSignIn from "$lib/components/EmailSignIn.svelte"
  import GoogleButton from "$lib/components/GoogleButton.svelte"
  import InstallHint from "$lib/components/InstallHint.svelte"
  import PhoneSignIn from "$lib/components/PhoneSignIn.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import QuestionLink from "$lib/components/QuestionLink.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import { googlePageError, signInWithGoogle } from "$lib/firebase"
  import { currentDevice, isInsideAnotherApp } from "$lib/install"
  import { appLink, pathAfterLogin } from "$lib/join_link"
  import { takeSignOutReason } from "$lib/sign_out_reason"
  import { createTimers, type Timers } from "$lib/timers"

  const timers: Timers = createTimers()

  const signOutReason: string = takeSignOutReason()

  // All on the same address, which can hold the join link to go on to
  let method: "none" | "email" | "phone" = "none"
  let isAboutOpen: boolean = false
  let error: string = ""

  function goTo(newMethod: typeof method) {
    error = ""
    method = newMethod
  }

  // Here too, because the installed app has a sign-in of its own: installing it later takes a
  // second one. But not to someone who opened a join link: the installed app would open without
  // their game. Nor over a text that explains something.
  $: canShowInstallHint = !$page.url.searchParams.has("next") && signOutReason === ""
  // The tip decides at first: any value here would replace its own
  let isInstallHintVisible: boolean | undefined

  // ---- Google ----

  /** Google refuses to sign anyone in there. */
  const isInChatApp: boolean = isInsideAnotherApp(currentDevice())

  let isSignedIn: boolean = false
  /** The last Google window that was opened, until it is known how it ended. */
  let googleWindow: Promise<void> | undefined

  /** Firebase keeps a failed check of this site for good: only a reload makes it try again. */
  let isReloadNeeded: boolean = false

  async function openGoogle() {
    if (isReloadNeeded) {
      window.location.reload()
      return
    }
    error = ""
    const isFollowed: () => boolean = () =>
      timers.isAlive() && method === "none" && googleWindow === ownWindow
    // Nothing may be awaited before this
    const ownWindow: Promise<void> = signInWithGoogle(isFollowed)
    googleWindow = ownWindow
    try {
      await ownWindow
      // The auth change listener does the rest (see firebase.ts)
      isSignedIn = true
    } catch (e) {
      if (authErrorCode(e) === "auth/network-request-failed") isReloadNeeded = true
      if (isFollowed()) showGoogleError(e)
      else logGoogleError(e)
    }
    if (googleWindow === ownWindow) googleWindow = undefined
  }

  /** Not the whole error, which can hold what Google says of the player. */
  function logGoogleError(e: unknown) {
    console.error(`Signing in with Google failed: ${authErrorCode(e) ?? "unknown error"}`)
  }

  function showGoogleError(e: unknown) {
    logGoogleError(e)
    error = signInErrorText(e)
  }

  // The player may be coming back from Google's page
  onMount(async () => {
    const e: unknown = await googlePageError()
    if (e !== undefined && method === "none" && googleWindow === undefined) showGoogleError(e)
  })

  let isLinkCopied: boolean = false

  /** To open this page, or the join link that led to it, in a browser that Google accepts. */
  function copyLink() {
    error = ""
    copyToClipboard(
      appLink(window.location.origin, pathAfterLogin($page.url.searchParams.get("next"))),
      () => {
        isLinkCopied = true
        timers.setTimeout(() => (isLinkCopied = false), 2000)
      },
      () => (error = "Couldn't copy the link."),
    )
  }
</script>

{#if method === "email"}
  <EmailSignIn on:back={() => goTo("none")} on:phone={() => goTo("phone")} />
{:else if method === "phone"}
  <PhoneSignIn>
    <PlayfulButton
      colors={DARK_BUTTON}
      extraClasses="w-full"
      on:click={() => goTo("none")}
      type="button"
    >
      Back
    </PlayfulButton>
  </PhoneSignIn>
{:else}
  {#if canShowInstallHint}
    <InstallHint bind:isVisible={isInstallHintVisible} />
  {/if}

  <AccountScreen
    {error}
    hasTipOnTop={canShowInstallHint && isInstallHintVisible === true}
    logoOnPhones={signOutReason === ""}
    title="Sign in"
  >
    {#if signOutReason !== ""}
      <p class="text-center" role="status">{signOutReason}</p>
    {/if}

    <svelte:fragment slot="buttons">
      {#if isInChatApp}
        <p class="text-center">To use Google, open this page in Safari or Chrome.</p>
        <PlayfulButton
          colors={DARK_BUTTON}
          extraClasses="w-full"
          on:click={copyLink}
          size="small"
          type="button"
        >
          {isLinkCopied ? "Copied" : "Copy the link"}
        </PlayfulButton>
      {:else}
        <GoogleButton enabled={!isSignedIn} on:click={openGoogle}>
          {isSignedIn ? "Signing in..." : "Continue with Google"}
        </GoogleButton>
      {/if}
      <PlayfulButton
        extraClasses="w-full"
        on:click={() => goTo("email")}
        size="small"
        type="button"
      >
        Continue with email
      </PlayfulButton>
      <div class="flex flex-col">
        <QuestionLink on:click={() => goTo("phone")} question="Have an old account?">
          Sign in with your phone number
        </QuestionLink>
        <TextButton on:click={() => (isAboutOpen = true)}>About this game</TextButton>
      </div>
    </svelte:fragment>
  </AccountScreen>

  <About bind:open={isAboutOpen} />
{/if}
