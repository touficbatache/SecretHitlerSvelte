<script lang="ts">
  import { type ComponentProps, createEventDispatcher, type EventDispatcher } from "svelte"

  import { goto } from "$app/navigation"
  import { page } from "$app/stores"
  import type { GameInfo } from "$lib/api_client"
  import { authErrorCode, signInErrorText } from "$lib/auth_errors"
  import { DARK_BUTTON } from "$lib/buttons"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import Bare from "$lib/components/Bare.svelte"
  import ChangeEmail from "$lib/components/ChangeEmail.svelte"
  import GameWarning from "$lib/components/GameWarning.svelte"
  import GoogleButton from "$lib/components/GoogleButton.svelte"
  import MergeAccounts, { type EmailToAdd } from "$lib/components/MergeAccounts.svelte"
  import PhoneSignIn from "$lib/components/PhoneSignIn.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PrivateText from "$lib/components/PrivateText.svelte"
  import type AccountSteps from "$lib/design/screens/AccountSteps.svelte"
  import {
    addFreedGoogle,
    addGoogle,
    refreshAccount,
    sendPasswordResetLink,
    setUserName,
    type TakenGoogleAccount,
    takenGoogleAccount,
  } from "$lib/firebase"
  import { createGameCheck, type GameCheck } from "$lib/game_check"
  import { currentDevice, isInsideAnotherApp, isWindowSilent } from "$lib/install"
  import { cleanNickname, nicknameProblem } from "$lib/nickname"
  import { loadWins, playerWins } from "$lib/player_wins"
  import { setSignOutReason } from "$lib/sign_out_reason"
  import { createTimers, type Timers } from "$lib/timers"
  import type { User } from "$lib/user"

  // The player's email, phone number and Google account, and what they can change. The email can't
  // be removed: every player needs one (see EmailGate.svelte).

  /** The player, with a verified email. Another player needs another MyAccount. */
  export let user: User
  /** Whether the first step has a button to go back: a window has its own to close it. */
  export let hasBack: boolean = false
  /** The new look's AccountSteps, which only its players download. */
  export let look: typeof AccountSteps | undefined = undefined

  const dispatch: EventDispatcher<{ back: null }> = createEventDispatcher<{ back: null }>()

  const timers: Timers = createTimers()

  const RESEND_DELAY_S: number = 30

  let step: "account" | "changeEmail" | "inGame" | "resetSent" | "confirm" | "merge" = "account"
  let error: string = ""
  let notice: string = ""
  /** What is being done, for the button that started it. */
  let doing: "addGoogle" | "resetPassword" | undefined

  $: hasPhone = user.phoneNumber !== ""
  $: hasPassword = user.signInMethods.includes("password")
  $: hasGoogle = user.signInMethods.includes("google.com")

  // The link was opened, and the app's data has reloaded
  let knownEmail: string | undefined = user.email
  $: if (user.email !== knownEmail) {
    knownEmail = user.email
    if (step === "changeEmail") goTo("account", "Email changed.")
  }

  function goTo(newStep: typeof step, newNotice: string = "") {
    error = ""
    notice = newNotice
    step = newStep
  }

  // ---- Nickname (new look) ----

  /** Saves the nickname, and resolves to why it couldn't, or to "". */
  async function saveName(typed: string): Promise<string> {
    const nickname: string = cleanNickname(typed)
    const problem: string | undefined = nicknameProblem(nickname, user.googleName)
    if (problem !== undefined) return problem
    if (nickname === user.name || (await setUserName(nickname))) return ""
    return "Couldn't save your nickname. Try again."
  }

  // ---- What the new look shows and does ----

  $: account = {
    name: user.name ?? "",
    wins: $playerWins.wins,
    areWinsLoading: $playerWins.isLoading,
    email: user.email ?? "",
    phone: user.phoneNumber,
    google: hasGoogle ? user.googleEmail ?? "added" : "",
    isStreaming: $page.data.streamerModeEnabled === true,
    hasPassword,
    canAddGoogle: !isInsideAnotherApp(currentDevice()),
    notice,
    error,
    doing,
  }

  const ACTIONS: Record<"history" | "addGoogle" | "changeEmail" | "resetPassword", () => unknown> =
    {
      history: () => goto("/history"),
      addGoogle: openGoogle,
      changeEmail: () => goTo("changeEmail"),
      resetPassword,
    }

  // Today's look has no frame: Bare only shows what is in it, and takes nothing
  const Frame: typeof AccountSteps = look ?? (Bare as unknown as typeof AccountSteps)
  let frame: ComponentProps<AccountSteps>
  $: frame = (
    look === undefined ? {} : { account, isFirst: step === "account", saveName }
  ) as ComponentProps<AccountSteps>

  function act({ detail }: CustomEvent<keyof typeof ACTIONS>) {
    ACTIONS[detail]()
  }

  // ---- Password ----

  /** The email that a link for a new password was sent to. */
  let resetSentTo: string | undefined
  let canSendReset: boolean = true

  const gameCheck: GameCheck = createGameCheck()
  /** The game that a new password could interrupt. */
  let currentGame: GameInfo | undefined

  async function resetPassword() {
    if (!canSendReset) {
      // It says how long to wait before another link
      goTo("resetSent")
      return
    }
    error = ""
    notice = ""
    doing = "resetPassword"
    const from: typeof step = step
    try {
      const found: Awaited<ReturnType<GameCheck["run"]>> = await gameCheck.run()
      if (step !== from) {
        // The player went back meanwhile
      } else if (found.game !== undefined) {
        currentGame = found.game
        step = "inGame"
      } else if (found.error !== undefined) {
        error = found.error
      } else {
        const email: string | undefined = user.email
        await sendPasswordResetLink()
        resetSentTo = email
        canSendReset = false
        timers.setTimeout(() => (canSendReset = true), RESEND_DELAY_S * 1000)
        if (step === from) goTo("resetSent")
      }
    } catch (e) {
      console.error(e)
      if (step === from) error = signInErrorText(e)
    }
    doing = undefined
  }

  function resetAnyway() {
    gameCheck.skip()
    step = resetSentTo === undefined ? "account" : "resetSent"
    resetPassword()
  }

  // ---- Google ----

  /** The last Google window that was opened, until it is known how it ended. */
  let googleWindow: Promise<void> | undefined
  /** The Google account to add, which another account has. */
  let taken: (TakenGoogleAccount & { by: "email" | "google" }) | undefined
  /** How many times the merge screens were opened: each time starts afresh. */
  let mergeCount: number = 0
  let mustSignInAgain: boolean = false

  async function openGoogle() {
    error = ""
    notice = ""
    // Nothing may be awaited before this
    const ownWindow: Promise<void> = addGoogle()
    googleWindow = ownWindow
    const isFollowed: () => boolean = () =>
      timers.isAlive() && step === "account" && doing === undefined && googleWindow === ownWindow
    try {
      await ownWindow
      if (isFollowed()) notice = "Google added."
    } catch (e) {
      logFailure(e)
      if (isFollowed()) await handleFailure(e)
    }
    if (googleWindow === ownWindow) googleWindow = undefined
  }

  /** Not the whole error, which can hold what Google says of the player. */
  function logFailure(e: unknown) {
    console.error(`Adding Google failed: ${authErrorCode(e) ?? e}`)
  }

  /** What the other account has, if that is why Google couldn't be added. */
  function takenBy(e: unknown): "email" | "google" | undefined {
    switch (authErrorCode(e)) {
      case "auth/credential-already-in-use":
        return "google"
      case "auth/email-already-in-use":
        return "email"
    }
    return undefined
  }

  async function handleFailure(e: unknown) {
    const by: "email" | "google" | undefined = takenBy(e)
    if (by === undefined) {
      if (authErrorCode(e) === "auth/requires-recent-login" && hasPhone) {
        goTo("confirm")
      } else {
        error = signInErrorText(e)
      }
      return
    }

    // Maybe by this very account, if it was added in another tab
    doing = "addGoogle"
    const account: User | undefined = await refreshAccount().catch(() => undefined)
    doing = undefined
    if (account?.signInMethods.includes("google.com")) {
      notice = "Google added."
      return
    }
    taken = { ...takenGoogleAccount(e), by }
    if (!hasPhone) {
      error =
        "That Google account already has its own Secret Hitler account. If you used your phone number before, sign in with it, then add Google here."
    } else if (taken.email === undefined) {
      error = "This Google account already has its own Secret Hitler account."
    } else {
      openMerge(false)
    }
  }

  function openMerge(isAgain: boolean) {
    mustSignInAgain = isAgain
    mergeCount++
    goTo("merge")
  }

  /** The merge screens are done: the other account shouldn't have the Google account any more. */
  async function addGoogleAgain({ detail }: CustomEvent<EmailToAdd>) {
    goTo("account")
    doing = "addGoogle"
    // The other account's wins are now this one's too
    if (look !== undefined && detail.merged === "both") loadWins()
    try {
      if (taken?.credential === undefined) throw new Error("Google has to be opened again")
      await addFreedGoogle(taken.credential)
      notice =
        detail.merged === "both"
          ? "Your accounts are merged, and Google is added."
          : "Google added."
    } catch (e) {
      logFailure(e)
      if (taken !== undefined && takenBy(e) !== undefined) {
        openMerge(true)
      } else {
        if (detail.merged !== undefined && !detail.isUnsure) {
          notice =
            detail.merged === "both" ? "Your games are together." : "The other account is deleted."
        }
        error = 'Google isn\'t added yet. Tap "Add Google" again.'
      }
    }
    doing = undefined
  }

  // ---- Coming back to the app ----

  let isCheckingReturn: boolean = false
  /** The new email that a link was sent to. */
  let newEmail: string | undefined

  /**
   * The player may have opened the link for a new email or password, which doesn't tell the app.
   * Closing the Google window comes back here too, but openGoogle goes on by itself.
   */
  async function handleReturn() {
    if (document.visibilityState !== "visible") return
    if (step !== "account" && step !== "changeEmail" && step !== "resetSent") return
    if (doing !== undefined || isCheckingReturn) return
    if (googleWindow !== undefined && !isWindowSilent(currentDevice())) return
    isCheckingReturn = true
    try {
      await refreshAccount()
    } catch (e) {
      console.error(e)
      // Firebase can end the session with the change. The app is then on its way to the login page.
      if (authErrorCode(e) === "auth/user-token-expired") explainSignOut()
    }
    isCheckingReturn = false
  }

  function explainSignOut() {
    const changes: string[] = []
    // Said on the sign-in page, which doesn't know about streamer mode
    if (newEmail !== undefined) changes.push(account.isStreaming ? "your new email" : newEmail)
    if (resetSentTo !== undefined) changes.push("your new password")
    if (changes.length === 0) return
    setSignOutReason(
      `You were signed out. If you opened the link we sent, sign in with ${changes.join(" or ")}.`,
    )
  }
</script>

<svelte:window on:focus={handleReturn} />
<svelte:document on:visibilitychange={handleReturn} />

<svelte:component
  this={Frame}
  {...frame}
  on:back={() => goTo("account")}
  on:choose={act}
  on:close={() => dispatch("back")}
>
  {#if step === "changeEmail"}
    <ChangeEmail
      on:back={() => goTo("account")}
      on:sent={({ detail }) => (newEmail = detail)}
      {user}
    />
  {:else if step === "inGame" && currentGame !== undefined}
    <GameWarning change="password" game={currentGame} on:skip={resetAnyway} />
  {:else if step === "resetSent"}
    <AccountScreen {error} hasBack on:back={() => goTo("account")} title="Reset password">
      <div class="flex flex-col gap-3 text-center">
        <p class="[overflow-wrap:anywhere]">
          We sent a link to <b><PrivateText text={resetSentTo ?? ""} /></b>. Open it to choose a new
          password.
        </p>
        <p>Check your spam folder too.</p>
        <p>Don't open it during a game: you may have to sign in again, with the new password.</p>
        {#if hasGoogle}
          <!-- Firebase only keeps the ways of signing in that it can prove again -->
          <p>It can take Google off your account. If it does, add it here again.</p>
        {/if}
        <p role="status">
          {#if !canSendReset}
            Sent. You can send another in {RESEND_DELAY_S} seconds.
          {/if}
        </p>
      </div>

      <svelte:fragment slot="buttons">
        <PlayfulButton
          enabled={canSendReset && doing === undefined}
          extraClasses="w-full"
          on:click={resetPassword}
          size="small"
          type="button"
        >
          {doing === "resetPassword" ? "Sending..." : "Send again"}
        </PlayfulButton>
      </svelte:fragment>
    </AccountScreen>
  {:else if step === "confirm"}
    <PhoneSignIn
      confirming={true}
      on:back={() => goTo("account")}
      on:confirmed={() => goTo("account", 'Thank you. Now tap "Add Google" again.')}
    />
  {:else if step === "merge" && taken?.email !== undefined}
    {#key mergeCount}
      <MergeAccounts
        email={taken.email}
        {mustSignInAgain}
        on:add={addGoogleAgain}
        on:cancel={() => goTo("account")}
        taken={taken.by}
        typedPassword={undefined}
        {user}
      />
    {/key}
  {:else if look === undefined}
    <AccountScreen {error} {hasBack} on:back={() => dispatch("back")} title="My account">
      <div class="flex flex-col gap-3 text-center [overflow-wrap:anywhere]">
        <p>Email: <b><PrivateText text={user.email ?? ""} /></b></p>
        {#if hasPhone}
          <p>Phone: <b><PrivateText text={user.phoneNumber} /></b></p>
        {/if}
        {#if hasGoogle}
          <p>
            Google:
            <b
              >{#if user.googleEmail !== undefined}<PrivateText
                  text={user.googleEmail}
                />{:else}added{/if}</b
            >
          </p>
        {/if}
        <p role="status">{notice}</p>
      </div>

      <svelte:fragment slot="buttons">
        <!-- Google refuses to sign anyone in inside a chat app -->
        {#if !hasGoogle && !isInsideAnotherApp(currentDevice())}
          <GoogleButton enabled={doing === undefined} on:click={openGoogle}>
            {doing === "addGoogle" ? "Adding Google..." : "Add Google"}
          </GoogleButton>
        {/if}
        {#if hasPassword}
          <PlayfulButton
            colors={DARK_BUTTON}
            enabled={doing === undefined}
            extraClasses="w-full"
            on:click={() => goTo("changeEmail")}
            size="small"
            type="button"
          >
            Change email
          </PlayfulButton>
          <PlayfulButton
            colors={DARK_BUTTON}
            enabled={doing === undefined}
            extraClasses="w-full"
            on:click={resetPassword}
            size="small"
            type="button"
          >
            {doing === "resetPassword" ? "Sending..." : "Reset password"}
          </PlayfulButton>
        {/if}
      </svelte:fragment>
    </AccountScreen>
  {/if}
</svelte:component>
