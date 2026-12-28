<script lang="ts" context="module">
  import type { AccountsToKeep } from "$lib/api_client"

  /**
   * What the app does next: it adds the email, or the Google account, which the other account
   * doesn't have any more.
   */
  export interface EmailToAdd {
    password: string
    /** The password is the one the other account had, not the one typed for this account. */
    isOtherPassword: boolean
    /**
     * What was kept, if the accounts were merged. "email" when the other account had no game: it
     * was there for its email only, and nothing is said about a merge.
     */
    merged?: Exclude<AccountsToKeep, "other"> | "email"
    /**
     * The other account may be gone since an earlier try, or still have the email. Only adding the
     * email tells: nothing can be said about a merge before that.
     */
    isUnsure?: boolean
    /** The email was taken off the account of someone else. */
    wasSomeoneElses?: boolean
  }

  /** The other account, whose email has to be verified before anything else. */
  export interface EmailToVerify {
    other: OtherAccount
    otherUser: User
    /** The one that opens it. */
    password: string
    /** It isn't the one typed for this account. */
    isOtherPassword: boolean
  }
</script>

<script lang="ts">
  import { createEventDispatcher, type EventDispatcher, onDestroy, onMount } from "svelte"

  import { goto } from "$app/navigation"
  import { page } from "$app/stores"
  import { isSameEmail } from "$lib/account"
  import * as ApiClient from "$lib/api_client"
  import type { ApiResponse, MergePreview, MergePreviewApiResponse } from "$lib/api_client"
  import { authErrorCode, signInErrorText } from "$lib/auth_errors"
  import { DARK_BUTTON } from "$lib/buttons"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import ForgotPassword from "$lib/components/ForgotPassword.svelte"
  import GoogleButton from "$lib/components/GoogleButton.svelte"
  import PhoneQuestion from "$lib/components/PhoneQuestion.svelte"
  import PhoneSignIn from "$lib/components/PhoneSignIn.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import PlayfulTextField from "$lib/components/PlayfulTextField.svelte"
  import PrivateText from "$lib/components/PrivateText.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import { signOut } from "$lib/firebase"
  import type { ApiError } from "$lib/game_action"
  import { rememberPasswordReset } from "$lib/local_session"
  import { openOtherAccount, type OtherAccount } from "$lib/other_account"
  import { HIDDEN_TEXT } from "$lib/private_text"
  import { createTimers, type Timers } from "$lib/timers"
  import type { User } from "$lib/user"

  // The email or the Google account that the player wants to add already has an account. If they can
  // sign in to it, the two accounts become one. They stay signed in to their own account all along (see
  // other_account.ts), and no game or account is touched before they confirm. One thing can't be
  // helped: the first time an account is opened with Google, Firebase gives it the Google name.
  // If its email wasn't verified, it also loses its password and phone number.
  //
  // With an account that has no game, there is nothing to choose. It is mostly the one that
  // EmailGate.svelte has just created to verify the email. If the email was mistyped, its owner may
  // have opened the link, or signed in to that account with Google meanwhile. The password is the
  // player's then, and proves nothing: they are asked if the email is theirs, or to use Google.

  /** The email to add, or the one of the Google account to add. */
  export let email: string
  /**
   * What the other account already has. With a Google account, only Google can open it: its own
   * email can be another one.
   */
  export let taken: "email" | "google" = "email"
  /** The proof that the player holds the other account was refused: they give it again. */
  export let mustSignInAgain: boolean = false
  /** The player has just added their Google account to the other account, which proves it's theirs. */
  export let isGoogleProven: boolean = false
  /** The password they want for that email, or undefined to add a Google account. */
  export let typedPassword: string | undefined
  /** The signed-in player. */
  export let user: User

  const dispatch: EventDispatcher<{ add: EmailToAdd; verify: EmailToVerify; cancel: null }> =
    createEventDispatcher<{ add: EmailToAdd; verify: EmailToVerify; cancel: null }>()

  const timers: Timers = createTimers()
  const other: OtherAccount = openOtherAccount()
  /** Someone else closes it. */
  let isHandedOver: boolean = false
  onDestroy(() => {
    if (!isHandedOver) other.close()
  })

  const dateFormatter: Intl.DateTimeFormat = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })

  type Step =
    | "checking"
    | "signIn"
    | "forgotPassword"
    | "phoneQuestion"
    | "emailQuestion"
    | "merge"
    | "sharedGame"
    | "delete"
    | "unfinishedGame"
    | "confirm"

  const isAddingGoogle: boolean = typedPassword === undefined

  let step: Step = mustSignInAgain || isAddingGoogle ? "signIn" : "checking"
  let error: string = mustSignInAgain ? "Please sign in to the other account again." : ""
  let isBusy: boolean = false
  let isGoogleReady: boolean = false

  /** The one in the field, and the one to add with the email. */
  let password: string = ""
  let passwordToAdd: string = typedPassword ?? ""
  let isOtherPassword: boolean = false

  let otherUser: User | undefined
  /** Whether they signed in to it with Google, not with its password. */
  let isGoogleUsed: boolean = false
  $: isStreaming = $page.data.streamerModeEnabled === true
  $: otherEmail = otherUser?.email ?? email
  let preview: MergePreview | undefined
  /** Whether the player said that this account, or its email, is theirs. */
  let isSaidTheirs: boolean = false
  /** Whether a merge was already sent without asking what to keep. */
  let isMergeTried: boolean = false
  /** With a shared game, the account to keep. */
  let keep: "this" | "other" = "this"
  /** An earlier request may have deleted the signed-in account, without an answer. */
  let mayBeDeleted: boolean = false

  /** What the server refused until the player confirms that it's them, and where they were. */
  let refused: { request: () => Promise<void>; from: Step } | undefined

  onMount(() => {
    other.isReady.then(() => (isGoogleReady = true))
    // The player may have typed the password that the account already has
    const typed: string | undefined = typedPassword
    if (typed !== undefined && !mustSignInAgain) run(() => signInWithPassword(typed))
  })

  /** Runs one request at a time, and says what went wrong. */
  async function run(request: () => Promise<void>) {
    if (isBusy) return
    error = ""
    isBusy = true
    try {
      await request()
    } catch (e) {
      console.error(e)
      error = signInErrorText(e)
    }
    if (step === "checking") step = preview?.outcome ?? "signIn"
    isBusy = false
  }

  /** Leaves this screen as it is, busy, until the app replaces it. */
  function stayBusy(): Promise<void> {
    return new Promise(() => undefined)
  }

  function addEmail(emailToAdd: Omit<EmailToAdd, "password" | "isOtherPassword">): Promise<void> {
    if (timers.isAlive()) {
      dispatch("add", { password: passwordToAdd, isOtherPassword, ...emailToAdd })
    }
    return stayBusy()
  }

  // ---- Signing in to the other account ----

  /** The last way of signing in that the player tried. An earlier Google window may still be open. */
  let attempt: number = 0

  async function signInWithPassword(typed: string) {
    const isFirstTry: boolean = step === "checking"
    attempt++
    try {
      otherUser = await other.signInWithPassword(email, typed)
    } catch (e) {
      if (!isWrongPassword(e)) {
        // Not to be typed again for the next try
        password = typed
        throw e
      }
      // The first time, they typed the password they want, not the one the account has
      if (!isFirstTry) {
        error = "Wrong password. If you used Google with this email, continue with Google."
      }
      return
    }
    isGoogleUsed = false
    password = typed
    passwordToAdd = typed
    isOtherPassword = !isFirstTry
    // This account must never get an email that isn't verified (see addEmail in firebase.ts). With a
    // Google account to add, it already has a verified one, and keeps it.
    const mustVerify: boolean =
      !isAddingGoogle && otherUser.uid !== user.uid && !otherUser.emailVerified
    if (mustVerify && timers.isAlive()) {
      isHandedOver = true
      dispatch("verify", { other, otherUser, password, isOtherPassword })
      return stayBusy()
    }
    await followSignIn(otherUser)
  }

  async function followSignIn({ uid, phoneNumber }: User) {
    // Merged meanwhile in another tab: this is the player's own account, which has the email. That
    // merge ended the session of this tab, which this new one replaces.
    if (uid === user.uid) {
      await other.useInApp()
      return addEmail({ isUnsure: true })
    }
    if (phoneNumber !== "") {
      step = "phoneQuestion"
    } else {
      await showPreview()
    }
  }

  function confirmPhone() {
    // Not to be asked again if they keep that account
    rememberPasswordReset(undefined)
    isSaidTheirs = true
    run(showPreview)
  }

  function confirmEmail() {
    isSaidTheirs = true
    run(showPreview)
  }

  function isWrongPassword(e: unknown): boolean {
    return ["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"].includes(
      authErrorCode(e) ?? "",
    )
  }

  /**
   * The other buttons stay usable meanwhile: the browser may never say that the window was closed.
   * The window opens before anything else is awaited, or the browser would block it.
   */
  async function signInWithGoogle() {
    error = ""
    const signIn: Promise<User | undefined> = other.signInWithGoogle(email, (account) =>
      isSameEmail(taken === "google" ? account.googleEmail : account.email, email),
    )
    const ownAttempt: number = ++attempt
    const isLatest: () => boolean = () =>
      timers.isAlive() && step === "signIn" && !isBusy && attempt === ownAttempt
    try {
      const account: User | undefined = await signIn
      if (!isLatest()) return
      if (account === undefined) {
        error = `That Google account uses another email.${
          isAddingGoogle ? ` Choose ${isStreaming ? HIDDEN_TEXT : email}.` : ""
        }`
        return
      }
      if (!isAddingGoogle && !account.emailVerified) {
        // This account must never get such an email, see signInWithPassword
        error = "Google couldn't verify this email. Use another one."
        return
      }
      otherUser = account
      isGoogleUsed = true
      passwordToAdd = typedPassword ?? ""
      isOtherPassword = false
      await run(() => followSignIn(account))
    } catch (e) {
      console.error(e)
      if (!isLatest()) return
      error =
        authErrorCode(e) === "auth/account-exists-with-different-credential"
          ? "This account doesn't open with Google. Use its password."
          : signInErrorText(e)
    }
  }

  /** The other account isn't theirs: only its email is, and it becomes free. */
  async function freeEmail() {
    if (await other.freeEmail()) return addEmail({ wasSomeoneElses: true })
    error = isAddingGoogle
      ? "Couldn't take your Google account off that account. Go back, and use another one."
      : "Couldn't take your email off that account. Use another email."
  }

  // ---- The merge ----

  /** The proof for the API, or undefined if Firebase refuses to renew it: the account may be gone. */
  async function otherToken(): Promise<string | undefined> {
    try {
      return await other.idToken()
    } catch (e) {
      if (authErrorCode(e) === "auth/network-request-failed") throw e
      console.error(e)
      return undefined
    }
  }

  /**
   * The other account can't be proven any more: too long ago, or it is gone since an earlier try.
   * The email is then free. If it isn't, the player signs in to the other account again.
   */
  function handleUnproven(accounts?: AccountsToKeep): Promise<void> {
    return addEmail({ merged: accounts && mergedInto(accounts), isUnsure: true })
  }

  async function showPreview() {
    const token: string | undefined = await otherToken()
    if (token === undefined) return handleUnproven()

    const response: MergePreviewApiResponse = await ApiClient.previewMerge(token)
    if (response.success === undefined) {
      await handleRefusal(response.error, showPreview)
      return
    }
    preview = response.success
    if (hasNothingToKeep() && !isMergeTried) {
      if (mustProveGoogle()) {
        step = "signIn"
        error = "This account also opens with Google. If it's yours, continue with Google."
        return
      }
      if (mustAskEmail()) {
        step = "emailQuestion"
        return
      }
      isMergeTried = true
      await merge("both")
      // Still here: it was refused. The player can try again from the next screen.
      if (step === "confirm") return
    }
    step = preview.outcome
  }

  function hasNothingToKeep(): boolean {
    return !isAddingGoogle && preview?.outcome === "merge" && preview.otherAccount.games === 0
  }

  /** Whether the other account may be the one of someone else who uses Google (see the top). */
  function mustProveGoogle(): boolean {
    const hasGoogle: boolean = otherUser?.signInMethods.includes("google.com") === true
    return hasGoogle && !isGoogleUsed && !isGoogleProven
  }

  /** Whether only a password that they have just chosen opened the account (see the top). */
  function mustAskEmail(): boolean {
    return !isSaidTheirs && !isGoogleUsed && !isGoogleProven && !isOtherPassword
  }

  /** What to say of the merge, once the email is added. */
  function mergedInto(kept: AccountsToKeep): EmailToAdd["merged"] {
    if (kept === "other") return undefined
    return hasNothingToKeep() ? "email" : kept
  }

  async function merge(accounts: AccountsToKeep) {
    const token: string | undefined = await otherToken()
    if (token === undefined) return handleUnproven(accounts)

    const response: ApiResponse = await ApiClient.mergeAccounts(token, accounts, mayBeDeleted)
    const { error: refusal } = response
    if (refusal === undefined) {
      await finish(accounts)
    } else if (mayBeDeleted && refusal.code === "UNAUTHENTICATED") {
      await finish("other")
    } else {
      if (accounts === "other" && (refusal.code === "NETWORK" || refusal.status >= 500)) {
        mayBeDeleted = true
      }
      await handleRefusal(refusal, () => merge(accounts), accounts)
    }
  }

  async function finish(kept: AccountsToKeep) {
    if (kept !== "other") return addEmail({ merged: mergedInto(kept) })

    mayBeDeleted = true
    // The page closes these screens when its account changes
    await other.useInApp()
    return stayBusy()
  }

  async function handleRefusal(
    refusal: ApiError | undefined,
    request: () => Promise<void>,
    accounts?: AccountsToKeep,
  ) {
    switch (refusal?.code) {
      case "RECENT_SIGN_IN_REQUIRED":
        refused = { request, from: step }
        step = "confirm"
        return
      case "OTHER_ACCOUNT_UNPROVEN":
        return handleUnproven(accounts)
      case "UNFINISHED_GAME":
      case "SHARED_GAME":
      case "INVALID_REQUEST":
        // The games changed since the preview
        if (accounts !== undefined) {
          const before: MergePreview["outcome"] | undefined = preview?.outcome
          await showPreview()
          if (preview?.outcome === before && error === "") {
            error = "Something went wrong. Try again."
          }
          return
        }
        break
      case "GAME_BUSY":
        error =
          accounts === "this" || accounts === "other"
            ? "Something is still changing. Try again. If you chose the other account before, wait a few minutes."
            : "Something is still changing in one of your games. Try again."
        return
      case "NETWORK":
        error = refusal.message
        return
    }
    error = "Something went wrong. Try again."
  }

  function retryRefused() {
    if (refused === undefined) return
    step = refused.from
    run(refused.request)
  }

  function cancelConfirm() {
    const from: Step = refused?.from ?? "signIn"
    goTo(from === "checking" ? "signIn" : from)
  }

  function goTo(newStep: Step) {
    error = ""
    step = newStep
  }

  function countText(count: number, noun: string): string {
    return `${count} ${noun}${count === 1 ? "" : "s"}`
  }

  /** The next whole minute, so that it isn't too early then. */
  function dateText(time: number): string {
    return dateFormatter.format(Math.ceil(time / 60_000) * 60_000)
  }
</script>

{#if step === "checking"}
  <AccountScreen title="Checking your email...">
    <div class="flex justify-center py-4">
      <PlayfulSpinner color="#fff" />
    </div>
  </AccountScreen>
{:else if step === "signIn"}
  <AccountScreen
    {error}
    hasBack={isAddingGoogle}
    isBackEnabled={!isBusy}
    on:back={() => dispatch("cancel")}
    title={taken === "google"
      ? "This Google account is already used"
      : "This email already has an account"}
  >
    <div class="flex flex-col gap-4">
      {#if taken === "google"}
        <p class="text-center [overflow-wrap:anywhere]">
          <b><PrivateText text={email} /></b> already has its own Secret Hitler account. If it's yours,
          sign in to it and we'll put your two accounts together.
        </p>
      {:else}
        <p class="text-center">
          If it's yours, sign in to it and we'll put your two accounts together.
        </p>
        <PlayfulTextField
          autocomplete="current-password"
          bind:value={password}
          disabled={isBusy}
          label="Password of {isStreaming ? HIDDEN_TEXT : email}"
          on:input={() => (error = "")}
          type="password"
        />
      {/if}
    </div>

    <svelte:fragment slot="buttons">
      {#if taken === "email"}
        <PlayfulButton
          enabled={password.length > 0 && !isBusy}
          extraClasses="w-full"
          on:click={() => run(() => signInWithPassword(password))}
          size="small"
          type="submit"
        >
          {isBusy ? "Checking..." : "Continue"}
        </PlayfulButton>
      {/if}
      <GoogleButton
        colors={taken === "email" ? DARK_BUTTON : undefined}
        enabled={isGoogleReady && !isBusy}
        on:click={signInWithGoogle}
      >
        Continue with Google
      </GoogleButton>
      <div class="flex flex-col">
        {#if taken === "email"}
          <TextButton disabled={isBusy} on:click={() => goTo("forgotPassword")}>
            Forgot password?
          </TextButton>
        {/if}
        {#if !isAddingGoogle}
          <TextButton disabled={isBusy} on:click={() => dispatch("cancel")}
            >Use another email</TextButton
          >
        {/if}
      </div>
    </svelte:fragment>
  </AccountScreen>
{:else if step === "forgotPassword"}
  <ForgotPassword {email} isEmailFixed={true} on:back={() => goTo("signIn")} />
{:else if step === "phoneQuestion" && otherUser !== undefined}
  <PhoneQuestion
    {error}
    hasBack={isAddingGoogle}
    {isBusy}
    on:back={() => dispatch("cancel")}
    on:no={() => run(freeEmail)}
    on:yes={confirmPhone}
    phoneNumber={otherUser.phoneNumber}
  >
    {#if !isAddingGoogle}
      <TextButton disabled={isBusy} on:click={() => dispatch("cancel")}
        >Use another email</TextButton
      >
    {/if}
  </PhoneQuestion>
{:else if step === "emailQuestion"}
  <AccountScreen {error} title="Is this your email?">
    <div class="flex flex-col gap-3 text-center">
      <p class="[overflow-wrap:anywhere]"><b><PrivateText text={otherEmail} /></b></p>
      <p>Check every letter: whoever reads this inbox can get into your account.</p>
    </div>

    <svelte:fragment slot="buttons">
      <PlayfulButton
        enabled={!isBusy}
        extraClasses="w-full"
        on:click={confirmEmail}
        size="small"
        type="button"
      >
        {isBusy ? "Checking..." : "Yes, it's mine"}
      </PlayfulButton>
      <PlayfulButton
        colors={DARK_BUTTON}
        enabled={!isBusy}
        extraClasses="w-full"
        on:click={() => dispatch("cancel")}
        size="small"
        type="button"
      >
        No, use another email
      </PlayfulButton>
    </svelte:fragment>
  </AccountScreen>
{:else if step === "confirm"}
  <PhoneSignIn confirming={true} on:back={cancelConfirm} on:confirmed={retryRefused}>
    <div class="flex flex-col text-center">
      <p class="[overflow-wrap:anywhere]">
        Can't get the code? Sign out, then sign in to the account of <b
          ><PrivateText text={otherEmail} /></b
        >. This phone account won't be changed.
      </p>
      <TextButton on:click={signOut}>Sign out</TextButton>
    </div>
  </PhoneSignIn>
{:else if step === "merge" && preview !== undefined}
  <AccountScreen
    {error}
    hasBack={isAddingGoogle}
    isBackEnabled={!isBusy}
    on:back={() => dispatch("cancel")}
    title="Put your two accounts together?"
  >
    <div class="flex flex-col gap-3 text-center">
      <p class="[overflow-wrap:anywhere]">
        Phone account: <b>{countText(preview.thisAccount.games, "game")}</b><br />
        Account of <PrivateText text={otherEmail} />:
        <b>{countText(preview.otherAccount.games, "game")}</b>
      </p>
      {#if isAddingGoogle}
        <p class="[overflow-wrap:anywhere]">
          You'll have one account with all your games. Your nickname stays. You'll sign in with your
          phone number, <PrivateText text={user.email ?? ""} /> or Google.
        </p>
      {:else}
        <p>
          You'll have one account with all your games. Your
          {user.name !== undefined
            ? "nickname and your phone sign-in stay"
            : "phone sign-in stays"}.
        </p>
      {/if}
      <p>The other account's name stays in its old games.</p>
    </div>

    <svelte:fragment slot="buttons">
      <PlayfulButton
        enabled={!isBusy}
        extraClasses="w-full"
        on:click={() => run(() => merge("both"))}
        type="submit"
      >
        {isBusy ? "Merging..." : "Merge"}
      </PlayfulButton>
      {#if !isAddingGoogle}
        <TextButton disabled={isBusy} on:click={() => dispatch("cancel")}
          >Use another email</TextButton
        >
      {/if}
    </svelte:fragment>
  </AccountScreen>
{:else if step === "sharedGame" && preview !== undefined}
  <AccountScreen
    {error}
    hasBack={isAddingGoogle}
    isBackEnabled={!isBusy}
    on:back={() => dispatch("cancel")}
    title="These accounts can't be merged"
  >
    <div class="flex flex-col gap-3 text-center">
      <p>
        They were in the same game
        {preview.sharedGames === 1 ? "once" : `${preview.sharedGames} times`}, and one person can't
        be two players. Choose the one to keep:
      </p>
      <p class="[overflow-wrap:anywhere]">
        Phone account: <b>{countText(preview.thisAccount.games, "game")}</b><br />
        Account of <PrivateText text={otherEmail} />:
        <b>{countText(preview.otherAccount.games, "game")}</b>
      </p>
    </div>

    <svelte:fragment slot="buttons">
      <PlayfulButton
        extraClasses="w-full"
        on:click={() => {
          keep = "this"
          goTo("delete")
        }}
        size="small"
        type="button"
      >
        Keep phone account
      </PlayfulButton>
      <PlayfulButton
        extraClasses="w-full"
        on:click={() => {
          keep = "other"
          goTo("delete")
        }}
        size="small"
        type="button"
      >
        {isAddingGoogle ? "Keep other account" : "Keep email account"}
      </PlayfulButton>
      {#if !isAddingGoogle}
        <TextButton on:click={() => dispatch("cancel")}>Use another email</TextButton>
      {/if}
    </svelte:fragment>
  </AccountScreen>
{:else if step === "delete" && preview !== undefined}
  <AccountScreen
    {error}
    hasBack
    isBackEnabled={!isBusy}
    on:back={() => goTo("sharedGame")}
    title={keep === "other"
      ? "Delete your phone account?"
      : isAddingGoogle
      ? "Delete the other account?"
      : "Delete the email account?"}
  >
    <div class="flex flex-col gap-3 text-center">
      <p>
        You'll lose its history of
        <b>
          {countText(
            keep === "this" ? preview.otherAccount.games : preview.thisAccount.games,
            "game",
          )}
        </b>
        and its settings. This can't be undone.
      </p>
      {#if keep === "this"}
        <p class="[overflow-wrap:anywhere]">
          It's the account of <b><PrivateText text={otherEmail} /></b>.
        </p>
      {/if}
      <p>The other players keep those games in their history.</p>
      {#if keep === "other"}
        <p class="[overflow-wrap:anywhere]">
          Your phone number{#if isAddingGoogle}{" and "}<PrivateText text={user.email ?? ""} />{/if}
          won't open the account you keep. Sign in with <b><PrivateText text={otherEmail} /></b> from
          now on.
        </p>
      {/if}
    </div>

    <svelte:fragment slot="buttons">
      <PlayfulButton
        enabled={!isBusy}
        extraClasses="w-full"
        on:click={() => run(() => merge(keep))}
        size="small"
        type="button"
      >
        {isBusy ? "Deleting..." : "Delete and continue"}
      </PlayfulButton>
    </svelte:fragment>
  </AccountScreen>
{:else if step === "unfinishedGame" && preview !== undefined}
  <AccountScreen
    {error}
    hasBack={isAddingGoogle}
    isBackEnabled={!isBusy}
    on:back={() => dispatch("cancel")}
    title="One of your accounts is in a game"
  >
    <div class="flex flex-col gap-3 text-center">
      <p class="[overflow-wrap:anywhere]">
        {#if preview.thisAccount.unfinishedGames > 0}
          Phone account:
          <b>{countText(preview.thisAccount.unfinishedGames, "unfinished game")}</b>.<br />
        {/if}
        {#if preview.otherAccount.unfinishedGames > 0}
          Account of <PrivateText text={otherEmail} />:
          <b>{countText(preview.otherAccount.unfinishedGames, "unfinished game")}</b>. Sign in to
          that account to play.
          {#if otherUser?.signInMethods.includes("password") === false}
            It has no password: sign out, then tap "Forgot password?".
          {/if}
        {/if}
      </p>
      <p>Finish the game, then come back here. If it hasn't started yet, you can also leave it.</p>
      {#if preview.availableAt !== undefined}
        <p>If nobody plays it any more, you can merge from {dateText(preview.availableAt)}.</p>
      {/if}
    </div>

    <svelte:fragment slot="buttons">
      <PlayfulButton
        enabled={!isBusy}
        extraClasses="w-full"
        on:click={() => run(showPreview)}
        size="small"
        type="submit"
      >
        {isBusy ? "Checking..." : "Try again"}
      </PlayfulButton>
      <PlayfulButton
        colors={DARK_BUTTON}
        enabled={!isBusy}
        extraClasses="w-full"
        on:click={() => goto("/history")}
        size="small"
        type="button"
      >
        Game history
      </PlayfulButton>
      {#if !isAddingGoogle}
        <TextButton disabled={isBusy} on:click={() => dispatch("cancel")}
          >Use another email</TextButton
        >
      {/if}
    </svelte:fragment>
  </AccountScreen>
{/if}
