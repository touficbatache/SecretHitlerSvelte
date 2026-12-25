<script lang="ts">
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import { goto, invalidateAll } from "$app/navigation"
  import { gameBeingPlayed, hasPhoneToConfirm, hasVerifiedEmail, isSameEmail } from "$lib/account"
  import * as ApiClient from "$lib/api_client"
  import type { GameInfo, GameInfoApiResponse, GameplayApiResponse } from "$lib/api_client"
  import { authErrorCode, signInErrorText } from "$lib/auth_errors"
  import { DARK_BUTTON } from "$lib/buttons"
  import { serverNow } from "$lib/clock"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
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
    sendVerificationLink,
    signedInUserId,
    signOut,
  } from "$lib/firebase"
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
  let gameCheck: "needed" | "failed" | "skipped" = "needed"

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
    if (gameCheck === "skipped") return true

    const response: GameInfoApiResponse = await ApiClient.getGamesForSelf()
    if (response.success === undefined) {
      // Only the player knows, then. They mustn't be blocked by a server that can't tell.
      if (gameCheck === "failed") return true
      gameCheck = "failed"
      error = "Couldn't check whether you're in a game. If you aren't, tap again to go on."
      return false
    }
    currentGame = gameBeingPlayed(response.success, serverNow())
    if (currentGame === undefined) return true
    step = "inGame"
    return false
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
    gameCheck = "skipped"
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
          "Someone added your email to their account by mistake. We took it off. Now sign in with your phone number, then add your email.",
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
    if (!(await removeEmail())) throw new Error("The account still has its email")
    wasSomeoneElses = false
    rememberVerifyingEmail(false)
    // Often a typo: easier to correct than to type again
    typedEmail = accountEmail
    step = "addEmail"
  }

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
    if (isBusy || isCheckingReturn) return
    isCheckingReturn = true
    // The button is there to try again, and says what went wrong
    await checkEmail().catch(console.error)
    isCheckingReturn = false
  }

  async function backToCurrentGame(code: string) {
    error = ""
    isBusy = true
    const response: GameplayApiResponse = await ApiClient.joinGame(code)
    if (response.error !== undefined) {
      error = response.error.message
      isBusy = false
    } else if (timers.isAlive()) {
      await openGame()
    }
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
{:else if step === "inGame"}
  <AccountScreen {error} title="You're in a game">
    <p class="text-center">
      Finish it first: changing your email now can sign out the device you play on.
    </p>

    <svelte:fragment slot="buttons">
      <PlayfulButton
        enabled={!isBusy}
        extraClasses="w-full"
        on:click={() => currentGame !== undefined && backToCurrentGame(currentGame.code)}
        size="small"
        type="submit"
      >
        Back to your game
      </PlayfulButton>
      <TextButton
        disabled={isBusy}
        on:click={() => {
          gameCheck = "skipped"
          retryChange()
        }}
      >
        I'm not playing it any more
      </TextButton>
    </svelte:fragment>
  </AccountScreen>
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
    </svelte:fragment>
  </AccountScreen>
{/if}
