<script lang="ts">
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import { goto, invalidateAll } from "$app/navigation"
  import { hasPhoneToConfirm, hasVerifiedEmail, isSameEmail } from "$lib/account"
  import * as ApiClient from "$lib/api_client"
  import type { GameInfo } from "$lib/api_client"
  import { authErrorCode, signInErrorText } from "$lib/auth_errors"
  import { DARK_BUTTON } from "$lib/buttons"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import GameWarning from "$lib/components/GameWarning.svelte"
  import GoogleButton from "$lib/components/GoogleButton.svelte"
  import MergeAccounts, { type EmailToAdd } from "$lib/components/MergeAccounts.svelte"
  import PhoneQuestion from "$lib/components/PhoneQuestion.svelte"
  import PhoneSignIn from "$lib/components/PhoneSignIn.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulTextField from "$lib/components/PlayfulTextField.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import {
    addEmail,
    currentUser,
    refreshAccount,
    removeEmail,
    removeGoogle,
    sendVerificationLink,
    signedInUserId,
    signOut,
    verifyEmailWithGoogle,
  } from "$lib/firebase"
  import { createGameCheck, type GameCheck } from "$lib/game_check"
  import { currentDevice, isInsideAnotherApp, isWindowSilent } from "$lib/install"
  import {
    isVerifyingEmail,
    readLinkSentTo,
    readPasswordResetEmail,
    rememberLinkSentTo,
    rememberPasswordReset,
    rememberVerifyingEmail,
  } from "$lib/local_session"
  import { setSignOutReason } from "$lib/sign_out_reason"
  import { createTimers, type Timers } from "$lib/timers"
  import type { User } from "$lib/user"

  // Shown in place of the page (see +layout.svelte) until the player has a verified email. It
  // follows its own steps, not the app's data: that one reloads with every change of the account,
  // which mustn't close this screen before its last step.

  /** The game this device remembers, if any. */
  export let gameCode: string | undefined
  /** The player, as they were when this opened. Another player needs another EmailGate. */
  export let user: User

  const dispatch: EventDispatcher<{ done: null }> = createEventDispatcher<{ done: null }>()

  const timers: Timers = createTimers()

  const MIN_PASSWORD_LENGTH: number = 6
  const RESEND_DELAY_S: number = 30

  type Step =
    | "phoneQuestion"
    | "addEmail"
    | "merge"
    | "lastStep"
    | "verifyEmail"
    | "verified"
    | "merged"
    | "inGame"
    | "confirm"

  let step: Step
  let error: string = ""
  let isBusy: boolean = false

  /** What the player types, kept from one step to the other. */
  let typedEmail: string = ""
  let password: string = ""
  /** The one that the other account had, if it is the one to add. */
  let otherPassword: string | undefined

  /** The email the account has. */
  let accountEmail: string = ""
  /** Whether this device had a link sent to it. One may also have been asked for elsewhere. */
  let isLinkSent: boolean = false
  let canSendLink: boolean = true

  /** The change of the email that waits for an answer or a code, and the step that asked for it. */
  let pending: { change: () => Promise<void>; from: Step } | undefined
  /** The game that a change of the email could interrupt. */
  let currentGame: GameInfo | undefined
  const gameCheck: GameCheck = createGameCheck()

  /** How many times the merge screens were opened: each time starts afresh. */
  let mergeCount: number = 0
  let mustSignInAgain: boolean = false
  /** What was kept, once this account was merged with the one that had the email. */
  let merged: EmailToAdd["merged"]
  let wasSomeoneElses: boolean = false
  /** The server hasn't said yet whether a merge already verified the email (see finishMerge). */
  let mayBeMerged: boolean = false

  if (hasPhoneToConfirm(user, readPasswordResetEmail())) {
    step = "phoneQuestion"
  } else {
    followAccount(user)
  }
  // The app may have been closed before the end of a merge, on this device or another one
  onMount(() => {
    if (step === "verifyEmail") finishEarlierMerge()
  })

  /** Goes to the step this account is at. */
  function followAccount(account: User) {
    error = ""
    if (account.email === undefined) {
      rememberVerifyingEmail(false)
      step = "addEmail"
      return
    }
    accountEmail = account.email
    isLinkSent = readLinkSentTo() === accountEmail
    if (hasVerifiedEmail(account)) {
      step = merged === "both" ? "merged" : "verified"
    } else {
      step = "verifyEmail"
    }
    if (step === "verifyEmail") rememberVerifyingEmail(true)
  }

  /**
   * Adds or takes off the email, which may sign out the player's other devices. If they seem to be
   * in a game, they are asked first. If Firebase wants to be sure it's them, a code is sent to
   * their phone. Either way the change is then run again.
   *
   * @param from the step to go back to if it fails
   */
  async function changeEmail(change: () => Promise<void>, from: Step = step) {
    if (isBusy) return
    error = ""
    isBusy = true
    pending = { change, from }
    try {
      if (await canChangeNow()) await change()
    } catch (e) {
      console.error(e)
      await handleFailure(e)
    }
    isBusy = false
  }

  function retryChange() {
    if (pending === undefined) return
    step = pending.from
    changeEmail(pending.change)
  }

  function cancelChange() {
    error = ""
    if (pending !== undefined) step = pending.from
  }

  async function canChangeNow(): Promise<boolean> {
    const found: Awaited<ReturnType<GameCheck["run"]>> = await gameCheck.run()
    currentGame = found.game
    if (currentGame !== undefined) step = "inGame"
    error = found.error ?? ""
    return currentGame === undefined && found.error === undefined
  }

  async function handleFailure(e: unknown) {
    const wasMerging: boolean = step === "merge"
    if (pending !== undefined) step = pending.from
    switch (authErrorCode(e)) {
      case "auth/requires-recent-login":
        if (user.phoneNumber !== "") {
          step = "confirm"
          return
        }
        break
      case "auth/email-already-in-use":
        // Maybe this very account, if it was added in another tab
        if (isSameEmail((await currentUser())?.email, typedEmail)) {
          await completeEmail().catch((e) => (error = signInErrorText(e)))
          return
        }
        mustSignInAgain = wasMerging
        merged = undefined
        mergeCount++
        step = "merge"
        return
      case "auth/provider-already-linked":
        // Added in another tab, or by a first try whose end was lost
        await completeEmail().catch((e) => (error = signInErrorText(e)))
        return
    }
    error = signInErrorText(e)
  }

  function submitEmail() {
    if (!/^\S+@\S+\.\S+$/.test(typedEmail.trim())) {
      error = "Enter a valid email."
    } else if (password.length < MIN_PASSWORD_LENGTH) {
      error = "Choose a longer password."
    } else {
      changeEmail(addTypedEmail)
    }
  }

  /** @param mergedThen what was kept, if adding the email shows that the accounts were merged */
  async function addTypedEmail(mergedThen: EmailToAdd["merged"] = merged) {
    await addEmail(typedEmail.trim(), password)
    merged = mergedThen
    await completeEmail()
  }

  /** The account has the email. It needs a link, unless a merge has already verified it. */
  async function completeEmail() {
    // With the email comes this account's phone number, which is theirs
    rememberPasswordReset(undefined)
    await finishMerge()
    followAccount(await refreshAccount())
    if (step === "verifyEmail" && !isLinkSent) await sendLink()
  }

  async function finishMerge() {
    mayBeMerged = (await ApiClient.finishMerge()) === undefined
  }

  function finishEarlierMerge() {
    mayBeMerged = true
    handleReturn()
  }

  /** The merge screens are done: the other account shouldn't have the email any more. */
  function addFreedEmail({ detail }: CustomEvent<EmailToAdd>) {
    password = detail.password
    if (detail.isOtherPassword) otherPassword = detail.password
    merged = detail.isUnsure ? undefined : detail.merged
    wasSomeoneElses = detail.wasSomeoneElses === true
    // They were asked before the merge
    gameCheck.skip()
    changeEmail(() => addTypedEmail(detail.merged), merged !== undefined ? "lastStep" : "addEmail")
  }

  async function confirmPhone() {
    rememberPasswordReset(undefined)
    if (hasVerifiedEmail(user) && !isVerifyingEmail()) {
      await finish()
    } else {
      followAccount(user)
      if (step === "verifyEmail") finishEarlierMerge()
    }
  }

  /** The signed-in account is someone else's. It keeps its phone number, and the email is free. */
  async function leaveAccount() {
    error = ""
    isBusy = true
    try {
      if (await removeEmail()) {
        rememberPasswordReset(undefined)
        setSignOutReason(
          "Someone added your email to their account by mistake. We took it off. Now create your own account with it.",
        )
        await signOut()
        return
      }
      error = "Couldn't take your email off that account."
    } catch (e) {
      console.error(e)
      error = signInErrorText(e)
    }
    isBusy = false
  }

  async function takeOffEmail() {
    // Left by a try to verify the email with it, whose end was lost. It would keep the email.
    await removeGoogle()
    if (!(await removeEmail())) throw new Error("The account still has its email")
    wasSomeoneElses = false
    rememberVerifyingEmail(false)
    // Often a typo: easier to correct than to type again
    typedEmail = accountEmail
    step = "addEmail"
  }

  /** The last Google window that was opened, until it is known how it ended. */
  let googleWindow: ReturnType<typeof verifyEmailWithGoogle> | undefined

  async function verifyWithGoogle() {
    error = ""
    // Nothing may be awaited before this
    const ownWindow: ReturnType<typeof verifyEmailWithGoogle> = verifyEmailWithGoogle()
    googleWindow = ownWindow
    let text: string = ""
    try {
      const result: Awaited<typeof ownWindow> = await ownWindow
      if (result === "verified") {
        const account: User = await refreshAccount()
        // Whatever the player did meanwhile, the account now has a verified email
        if (!isBusy && (step === "verifyEmail" || step === "addEmail")) followAccount(account)
        return
      }
      text =
        result === "otherEmail"
          ? otherGoogleText
          : "Google couldn't verify this email. Open the link we sent instead."
    } catch (e) {
      const code: string | undefined = authErrorCode(e)
      // Not the whole error, which can hold what Google says of the player
      console.error(`Verifying with Google failed: ${code ?? e}`)
      if (await removeUnfinishedGoogle(code)) {
        text = otherGoogleText
      } else if (code === "auth/credential-already-in-use") {
        text =
          "This Google account already has its own Secret Hitler account. Open the link we sent instead."
      } else {
        // The email of the Google account is the one of another account, so it isn't this one
        text = code === "auth/email-already-in-use" ? otherGoogleText : signInErrorText(e)
      }
    } finally {
      if (googleWindow === ownWindow) googleWindow = undefined
    }
    if (step === "verifyEmail" && !isBusy && googleWindow === undefined) error = text
  }

  /**
   * An earlier try can have stopped once Google was added, before it was taken off again. It would
   * then open this account for good, with the wrong email.
   *
   * @returns whether that was so
   */
  async function removeUnfinishedGoogle(code: string | undefined): Promise<boolean> {
    if (code !== "auth/credential-already-in-use" && code !== "auth/provider-already-linked") {
      return false
    }
    try {
      const account: User = await refreshAccount()
      if (account.emailVerified || !account.signInMethods.includes("google.com")) return false
      await removeGoogle()
      return true
    } catch (e) {
      console.error(`Taking Google off failed: ${authErrorCode(e) ?? "unknown error"}`)
      return false
    }
  }

  $: otherGoogleText = `That Google account uses another email. Choose ${accountEmail}, or open the link we sent.`

  async function sendLink() {
    error = ""
    canSendLink = false
    try {
      await sendVerificationLink()
      isLinkSent = true
      if (signedInUserId() === user.uid) rememberLinkSentTo(accountEmail)
      timers.setTimeout(() => (canSendLink = true), RESEND_DELAY_S * 1000)
    } catch (e) {
      console.error(e)
      error = signInErrorText(e)
      canSendLink = true
    }
  }

  /** Moves on if the link was opened, or if the email was added or taken off elsewhere. */
  async function checkEmail() {
    const from: Step = step
    if (step === "verifyEmail" && mayBeMerged) await finishMerge()
    const account: User = await refreshAccount()
    // The player may have done something else meanwhile
    if (step !== from || (step === "addEmail" && isBusy)) return
    const knownEmail: string | undefined = step === "addEmail" ? undefined : accountEmail
    if (hasVerifiedEmail(account) || account.email !== knownEmail) followAccount(account)
  }

  async function checkEmailNow() {
    error = ""
    isBusy = true
    try {
      await checkEmail()
      if (step === "verifyEmail") error = "Not verified yet. Open the link in the email first."
    } catch (e) {
      console.error(e)
      error = signInErrorText(e)
    }
    isBusy = false
  }

  let isCheckingReturn: boolean = false

  /**
   * The player often comes back from their emails, or from another tab where they added one. The
   * browser can say so twice, see below.
   */
  async function handleReturn() {
    if (document.visibilityState !== "visible") return
    if (step !== "addEmail" && step !== "verifyEmail") return
    // Closing the Google window comes back here too, but verifyWithGoogle goes on by itself
    if (isBusy || isCheckingReturn) return
    if (googleWindow !== undefined && !isWindowSilent(currentDevice())) return
    isCheckingReturn = true
    // The button is there to try again, and says what went wrong
    await checkEmail().catch(console.error)
    isCheckingReturn = false
  }

  /** From the waiting room, the layout moves the player on to the game's current page. */
  function openGame(): Promise<void> {
    return goto("/waitingRoom", { replaceState: true })
  }

  async function finish() {
    isBusy = true
    rememberVerifyingEmail(false)
    // The page underneath starts with the account as it is now
    await invalidateAll()
    dispatch("done")
  }

  /** This stays open until the other page is there: the one underneath could join a game. */
  async function changeWrongAddress() {
    isBusy = true
    await goto("/account")
    await finish()
  }
</script>

<svelte:window on:focus={handleReturn} />
<svelte:document on:visibilitychange={handleReturn} />

{#if step === "addEmail" || step === "verifyEmail"}
  <AccountScreen {error} title={step === "addEmail" ? "Add your email" : "Verify your email"}>
    {#if step === "addEmail"}
      <div class="flex flex-col gap-4">
        <p class="text-center">
          You'll sign in with it instead of your phone number. Your games and settings stay.
        </p>
        <div class="flex flex-col gap-1">
          <PlayfulTextField
            autocomplete="email"
            bind:value={typedEmail}
            disabled={isBusy}
            label="Email"
            on:input={() => (error = "")}
            type="email"
          />
          <span class="px-4 text-sm opacity-80">
            Check the address: whoever reads this inbox can get into your account.
          </span>
        </div>
        <div class="flex flex-col gap-1">
          <PlayfulTextField
            autocomplete="new-password"
            bind:value={password}
            disabled={isBusy}
            label="Password"
            on:input={() => (error = "")}
            type="password"
          />
          <span class="px-4 text-sm opacity-80">Choose a password of at least 6 characters</span>
        </div>
        <p class="text-center">Your other devices may be signed out.</p>
      </div>
    {:else}
      <div class="flex flex-col gap-2 text-center">
        <p class="[overflow-wrap:anywhere]">
          {#if isLinkSent}
            We sent a link to <b>{accountEmail}</b>. Open it, then come back here.
          {:else if !canSendLink}
            Sending a link to <b>{accountEmail}</b>...
          {:else}
            Open the link sent to <b>{accountEmail}</b>. If you didn't get one, tap "Send again".
          {/if}
        </p>
        {#if merged === "both"}
          <p>Your games are together now.</p>
        {:else if wasSomeoneElses}
          <p>
            Someone added your email to their account by mistake. We took it off. It's yours now.
          </p>
        {/if}
        <p>Check your spam folder too.</p>
        <p role="status">
          {#if !canSendLink && isLinkSent}
            Sent. You can send another in {RESEND_DELAY_S} seconds.
          {/if}
        </p>
      </div>
    {/if}

    <svelte:fragment slot="buttons">
      {#if step === "addEmail"}
        <PlayfulButton
          enabled={typedEmail.trim().length > 0 && password.length > 0 && !isBusy}
          extraClasses="w-full"
          on:click={submitEmail}
          type="submit"
        >
          {isBusy ? "Adding..." : "Continue"}
        </PlayfulButton>
      {:else}
        <PlayfulButton
          enabled={!isBusy}
          extraClasses="w-full"
          on:click={checkEmailNow}
          size="small"
          type="submit"
        >
          I've verified my email
        </PlayfulButton>
        <!-- Google refuses to sign anyone in inside a chat app -->
        {#if !isInsideAnotherApp(currentDevice())}
          <GoogleButton colors={DARK_BUTTON} enabled={!isBusy} on:click={verifyWithGoogle}>
            Verify with Google
          </GoogleButton>
        {/if}
        <PlayfulButton
          colors={DARK_BUTTON}
          enabled={canSendLink && !isBusy}
          extraClasses="w-full"
          on:click={sendLink}
          size="small"
          type="button"
        >
          Send again
        </PlayfulButton>
        <!-- An account without a phone number couldn't be opened any more without its email -->
        {#if user.phoneNumber !== ""}
          <PlayfulButton
            colors={DARK_BUTTON}
            enabled={!isBusy}
            extraClasses="w-full"
            on:click={() => changeEmail(takeOffEmail)}
            size="small"
            type="button"
          >
            Use another email
          </PlayfulButton>
        {:else}
          <p class="text-center text-sm">
            Wrong address? Sign out and create an account with the right one.
          </p>
        {/if}
      {/if}
      {#if gameCode !== undefined}
        <PlayfulButton
          colors={DARK_BUTTON}
          extraClasses="w-full"
          on:click={openGame}
          size="small"
          type="button"
        >
          Back to your game
        </PlayfulButton>
      {/if}
      <div class="flex justify-center gap-6">
        <TextButton on:click={() => goto("/history")}>Game history</TextButton>
        <TextButton on:click={signOut}>Sign out</TextButton>
      </div>
    </svelte:fragment>
  </AccountScreen>
{:else if step === "phoneQuestion"}
  <PhoneQuestion
    {error}
    {isBusy}
    on:no={leaveAccount}
    on:yes={confirmPhone}
    phoneNumber={user.phoneNumber}
  >
    <TextButton disabled={isBusy} on:click={signOut}>Sign out</TextButton>
  </PhoneQuestion>
{:else if step === "merge"}
  {#key mergeCount}
    <MergeAccounts
      email={typedEmail.trim()}
      {mustSignInAgain}
      on:add={addFreedEmail}
      on:cancel={() => (step = "addEmail")}
      typedPassword={password}
      {user}
    />
  {/key}
{:else if step === "lastStep"}
  <AccountScreen {error} title="One last step">
    <p class="text-center [overflow-wrap:anywhere]">
      {merged === "both" ? "Your games are together." : "The other account is deleted."}
      Now add <b>{typedEmail.trim()}</b> to this account.
    </p>

    <svelte:fragment slot="buttons">
      <PlayfulButton
        enabled={!isBusy}
        extraClasses="w-full"
        on:click={() => changeEmail(addTypedEmail)}
        type="submit"
      >
        {isBusy ? "Adding..." : "Try again"}
      </PlayfulButton>
      <TextButton
        disabled={isBusy}
        on:click={() => {
          error = ""
          step = "addEmail"
        }}
      >
        Use another email
      </TextButton>
    </svelte:fragment>
  </AccountScreen>
{:else if step === "inGame" && currentGame !== undefined}
  <GameWarning
    game={currentGame}
    on:skip={() => {
      gameCheck.skip()
      retryChange()
    }}
  />
{:else if step === "confirm"}
  <PhoneSignIn confirming={true} on:confirmed={retryChange}>
    <PlayfulButton colors={DARK_BUTTON} extraClasses="w-full" on:click={cancelChange} type="button">
      Back
    </PlayfulButton>
  </PhoneSignIn>
{:else}
  <AccountScreen title={step === "merged" ? "Your accounts are merged" : "Email verified"}>
    <p class="text-center [overflow-wrap:anywhere]">
      {#if step === "merged"}
        You can now sign in with <b>{accountEmail}</b> and
        {password === otherPassword ? "the other account's password" : "the password you chose"}.
      {:else if merged === "this" && password === otherPassword}
        From now on, sign in with <b>{accountEmail}</b> and the other account's password.
      {:else}
        From now on, sign in with <b>{accountEmail}</b>.
      {/if}
    </p>

    <svelte:fragment slot="buttons">
      <PlayfulButton enabled={!isBusy} extraClasses="w-full" on:click={finish} type="submit">
        Continue
      </PlayfulButton>
      {#if step === "verified"}
        <TextButton disabled={isBusy} on:click={changeWrongAddress}>
          Not your address? Change it in My account.
        </TextButton>
      {/if}
    </svelte:fragment>
  </AccountScreen>
{/if}
