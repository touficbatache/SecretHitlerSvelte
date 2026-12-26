<script lang="ts" context="module">
  // Not in the component: the player can go to another step of the sign-in page and back.

  /** Firebase keeps a failed check of this site for good: only a reload makes it try again. */
  let isReloadNeeded: boolean = false
  /** The player comes back from Google's page once: what went wrong there is only said then. */
  let isPageErrorRead: boolean = false
</script>

<script lang="ts">
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import { page } from "$app/stores"
  import { authErrorCode, signInErrorText } from "$lib/auth_errors"
  import { DARK_BUTTON } from "$lib/buttons"
  import { copyToClipboard } from "$lib/clipboard"
  import GoogleButton from "$lib/components/GoogleButton.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import { googlePageError, signInWithGoogle } from "$lib/firebase"
  import { currentDevice, isInsideAnotherApp } from "$lib/install"
  import { appLink, pathAfterLogin } from "$lib/join_link"
  import { createTimers, type Timers } from "$lib/timers"

  // Signing in with Google, on the sign-in page. The app of a chat only gets a link to copy.

  /** Whether the player is signing in with their password meanwhile. */
  export let isBusy: boolean = false

  /** What to say of the last try: empty when a new one starts. */
  const dispatch: EventDispatcher<{ error: string }> = createEventDispatcher<{ error: string }>()

  const timers: Timers = createTimers()

  /** Google refuses to sign anyone in there. */
  const isInChatApp: boolean = isInsideAnotherApp(currentDevice())

  let isSignedIn: boolean = false
  /** The last Google window that was opened, until it is known how it ended. */
  let googleWindow: Promise<void> | undefined
  // With their password instead: how that window ends doesn't matter any more
  $: if (isBusy) googleWindow = undefined

  async function openGoogle() {
    if (isReloadNeeded) {
      window.location.reload()
      return
    }
    dispatch("error", "")
    const isFollowed: () => boolean = () =>
      timers.isAlive() && !isBusy && googleWindow === ownWindow
    // Nothing may be awaited before this
    const ownWindow: Promise<void> = signInWithGoogle(isFollowed)
    googleWindow = ownWindow
    try {
      await ownWindow
      // The auth change listener does the rest (see firebase.ts)
      isSignedIn = true
    } catch (e) {
      if (authErrorCode(e) === "auth/network-request-failed") isReloadNeeded = true
      logError(e)
      if (isFollowed()) dispatch("error", signInErrorText(e))
    }
    if (googleWindow === ownWindow) googleWindow = undefined
  }

  /** Not the whole error, which can hold what Google says of the player. */
  function logError(e: unknown) {
    console.error(`Signing in with Google failed: ${authErrorCode(e) ?? "unknown error"}`)
  }

  // The player may be coming back from Google's page
  onMount(async () => {
    if (isPageErrorRead) return
    isPageErrorRead = true
    const e: unknown = await googlePageError()
    if (e === undefined) return
    logError(e)
    if (timers.isAlive() && !isBusy && googleWindow === undefined) {
      dispatch("error", signInErrorText(e))
    }
  })

  let isLinkCopied: boolean = false

  /** To open this page, or the join link that led to it, in a browser that Google accepts. */
  function copyLink() {
    dispatch("error", "")
    copyToClipboard(
      appLink(window.location.origin, pathAfterLogin($page.url.searchParams.get("next"))),
      () => {
        isLinkCopied = true
        timers.setTimeout(() => (isLinkCopied = false), 2000)
      },
      () => dispatch("error", "Couldn't copy the link."),
    )
  }
</script>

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
  <GoogleButton colors={DARK_BUTTON} enabled={!isSignedIn && !isBusy} on:click={openGoogle}>
    {isSignedIn ? "Signing in..." : "Continue with Google"}
  </GoogleButton>
{/if}
