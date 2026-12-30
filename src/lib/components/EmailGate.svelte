<script lang="ts" context="module">
  import type { OtherAccount } from "$lib/other_account"

  /** The account that a phone player's new email is verified on (see below). */
  interface NewAccount {
    /** The phone player. */
    ownerId: string
    account: OtherAccount
    email: string
    password: string
  }

  // Not in the component: the player can look at their game history meanwhile. It is only in memory,
  // so after a reload they type their password again.
  let newAccount: NewAccount | undefined

  function forgetNewAccount() {
    newAccount?.account.close()
    newAccount = undefined
  }
</script>

<script lang="ts">
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import { goto, invalidateAll } from "$app/navigation"
  import { page } from "$app/stores"
  import { hasPhoneToConfirm, hasVerifiedEmail, isSameEmail } from "$lib/account"
  import { addMergedEmail } from "$lib/add_email"
  import * as ApiClient from "$lib/api_client"
  import type { GameInfo } from "$lib/api_client"
  import { authErrorCode, signInErrorText } from "$lib/auth_errors"
  import { DARK_BUTTON } from "$lib/buttons"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import GameWarning from "$lib/components/GameWarning.svelte"
  import GoogleButton from "$lib/components/GoogleButton.svelte"
  import MergeAccounts, {
    type EmailToAdd,
    type EmailToVerify,
  } from "$lib/components/MergeAccounts.svelte"
  import PhoneQuestion from "$lib/components/PhoneQuestion.svelte"
  import PhoneSignIn from "$lib/components/PhoneSignIn.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulTextField from "$lib/components/PlayfulTextField.svelte"
  import PrivateText from "$lib/components/PrivateText.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import {
    currentUser,
    refreshAccount,
    removeGoogle,
    sendVerificationLink,
    signedInUserId,
    signOut as signOutOfApp,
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
  import { accountPageName } from "$lib/new_look"
  import { openOtherAccount } from "$lib/other_account"
  import { HIDDEN_TEXT } from "$lib/private_text"
  import { removeEmail } from "$lib/remove_email"
  import { setSignOutReason } from "$lib/sign_out_reason"
  import { createTimers, type Timers } from "$lib/timers"
  import type { User } from "$lib/user"

  // Shown in place of the page (see +layout.svelte) until the player has a verified email. It
  // follows its own steps, not the app's data: that one reloads with every change of the account,
  // which mustn't close this screen before its last step.
  //
  // A phone player's email is first verified on an account of its own, which is then merged into
  // theirs (see MergeAccounts.svelte). Firebase gives an account whose email isn't verified to
  // whoever signs in to that address with Google, so a typo would give theirs to a stranger. If their
  // account has such an email all the same, it is taken off and verified like a new one.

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
  /** The email that this device sent a link to before it was closed, if any. */
  let earlierEmail: string | undefined
  /** Whether the email was taken off this account because nobody had verified it. */
  let isUnverifiedTakenOff: boolean = false
  /** The one that the other account had, if it is the one to add. */
  let otherPassword: string | undefined

  /** The email the account has, or the one of the new account. */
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
  /** Whether the player has just added their Google account to the one to merge. */
  let isGoogleProven: boolean = false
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
    if (step === "verifyEmail") handleReturn()
  })

  /** Goes to the step this account is at. */
  function followAccount(account: User) {
    error = ""
    if (newAccount?.ownerId !== account.uid || account.email !== undefined) forgetNewAccount()
    if (newAccount !== undefined) {
      accountEmail = newAccount.email
      isLinkSent = readLinkSentTo() === accountEmail
      step = "verifyEmail"
      return
    }
    if (account.email === undefined) {
      // The email was taken off this account
      if (isVerifyingEmail()) rememberVerifyingEmail(false)
      earlierEmail = readLinkSentTo()
      if (typedEmail === "") typedEmail = earlierEmail ?? ""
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
    if (step === "verifyEmail") {
      rememberVerifyingEmail(true)
      // Another tab or device may be adding it right now
      mayBeMerged = true
    }
  }

  /**
   * Whether this account could go to a stranger (see the top). Not before the server has said that
   * no merge verified the email. Without a phone number, the email is the only way in: it stays.
   */
  function isAtRisk(account: User): boolean {
    return (
      !mayBeMerged &&
      account.phoneNumber !== "" &&
      account.email !== undefined &&
      !account.emailVerified
    )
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
        isGoogleProven = false
        merged = undefined
        mergeCount++
        step = "merge"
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
      changeEmail(createNewAccount)
    }
  }

  /** The typed email may have an account already: handleFailure then goes to the merge screens. */
  async function createNewAccount() {
    const account: OtherAccount = openOtherAccount()
    let email: string
    try {
      email = (await account.createAccount(typedEmail.trim(), password)).email ?? typedEmail
    } catch (e) {
      account.close()
      throw e
    }
    // With the email comes this account's phone number, which is theirs
    rememberPasswordReset(undefined)
    // An earlier link was for another account, which is gone
    rememberVerifyingEmail(false)
    merged = undefined
    await verifyNewAccount({ ownerId: user.uid, account, email, password })
  }

  /** @param created whose link may have been sent already, if it was created before a reload */
  async function verifyNewAccount(created: NewAccount) {
    forgetNewAccount()
    newAccount = created
    accountEmail = created.email
    isLinkSent = readLinkSentTo() === accountEmail
    step = "verifyEmail"
    if (!isLinkSent) await sendLink()
  }

  /** The email has an account that the player can open, but nobody has verified it yet. */
  function verifyOtherAccount({ detail }: CustomEvent<EmailToVerify>) {
    if (detail.isOtherPassword) otherPassword = detail.password
    verifyNewAccount({
      ownerId: user.uid,
      account: detail.other,
      email: detail.otherUser.email ?? typedEmail,
      password: detail.password,
    })
  }

  /**
   * The new account's email is verified: it can go to the player's own account. If Google verified
   * it, it isn't added there, but it opens any account that has its email verified.
   */
  function mergeNewAccount(
    { email, password: ownPassword }: NewAccount,
    isVerifiedWithGoogle: boolean = false,
  ) {
    forgetNewAccount()
    error = ""
    isGoogleProven = isVerifiedWithGoogle
    typedEmail = email
    password = ownPassword
    mustSignInAgain = false
    merged = undefined
    mergeCount++
    step = "merge"
  }

  /** @param mergedThen what was kept, if adding the email shows that the accounts were merged */
  async function addTypedEmail(mergedThen: EmailToAdd["merged"] = merged) {
    // From here on, a link would be one for this account
    rememberVerifyingEmail(false)
    if (!(await addMergedEmail(typedEmail.trim(), password))) {
      // Without a merge that proves it, the email has to be verified like any other
      await createNewAccount()
      return
    }
    merged = mergedThen
    await completeEmail()
  }

  /** The account has the email. It can't keep it, unless a merge has already verified it. */
  async function completeEmail() {
    // With the email comes this account's phone number, which is theirs
    rememberPasswordReset(undefined)
    await finishMerge()
    const account: User = await refreshAccount()
    const mustTakeOff: boolean = isAtRisk(account)
    followAccount(account)
    if (mustTakeOff) {
      await takeOffEmail()
      await createNewAccount()
    } else if (step === "verifyEmail" && !isLinkSent) {
      await sendLink()
    }
  }

  async function finishMerge() {
    mayBeMerged = (await ApiClient.finishMerge()) === undefined
  }

  /** The merge screens are done: the other account shouldn't have the email any more. */
  function addFreedEmail({ detail }: CustomEvent<EmailToAdd>) {
    password = detail.password
    if (detail.isOtherPassword) otherPassword = detail.password
    merged = detail.isUnsure ? undefined : detail.merged
    wasSomeoneElses = detail.wasSomeoneElses === true
    // They were asked before the merge
    gameCheck.skip()
    if (wasSomeoneElses) {
      changeEmail(createNewAccount, "addEmail")
      return
    }
    changeEmail(() => addTypedEmail(detail.merged), merged !== undefined ? "lastStep" : "addEmail")
  }

  async function confirmPhone() {
    rememberPasswordReset(undefined)
    if (hasVerifiedEmail(user) && !isVerifyingEmail()) {
      await finish()
    } else {
      followAccount(user)
      if (step === "verifyEmail") handleReturn()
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

  function useAnotherEmail() {
    const left: NewAccount | undefined = newAccount
    if (left === undefined) {
      changeEmail(takeOffEmail)
      return
    }
    // Nobody waits for that: at worst, an account is left with a mistyped email
    left.account.deleteIfNew().then(() => left.account.close())
    newAccount = undefined
    typedEmail = accountEmail
    askForAnotherEmail()
  }

  /** The player gives up on an email, which this account doesn't have. */
  function askForAnotherEmail() {
    // After a reload, the app would ask about its link
    rememberVerifyingEmail(false)
    earlierEmail = undefined
    isUnverifiedTakenOff = false
    wasSomeoneElses = false
    error = ""
    step = "addEmail"
  }

  function signOut() {
    forgetNewAccount()
    return signOutOfApp()
  }

  async function takeOffEmail() {
    // Left by a try to verify the email with it, whose end was lost. It would keep the email.
    await removeGoogle()
    if (!(await removeEmail())) throw new Error("The account still has its email")
    earlierEmail = undefined
    isUnverifiedTakenOff = false
    wasSomeoneElses = false
    rememberVerifyingEmail(false)
    // Often a typo: easier to correct than to type again
    typedEmail = accountEmail
    step = "addEmail"
  }

  /** The email that isn't verified leaves this account. The player then types their password again. */
  function takeOffUnverifiedEmail() {
    changeEmail(async () => {
      await takeOffEmail()
      isUnverifiedTakenOff = true
    }, "verifyEmail")
  }

  /** The last Google window that was opened, until it is known how it ended. */
  let googleWindow: ReturnType<typeof verifyEmailWithGoogle> | undefined

  async function verifyWithGoogle() {
    error = ""
    const verifying: NewAccount | undefined = newAccount
    // Nothing may be awaited before this
    const ownWindow: ReturnType<typeof verifyEmailWithGoogle> =
      verifying === undefined ? verifyEmailWithGoogle() : verifying.account.verifyEmailWithGoogle()
    googleWindow = ownWindow
    let text: string = ""
    try {
      const result: Awaited<typeof ownWindow> = await ownWindow
      if (result === "verified" && verifying !== undefined) {
        if (newAccount === verifying && !isBusy && step === "verifyEmail") {
          mergeNewAccount(verifying, true)
        }
        return
      }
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
      if (await removeUnfinishedGoogle(code, verifying?.account)) {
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
  async function removeUnfinishedGoogle(
    code: string | undefined,
    other: OtherAccount | undefined,
  ): Promise<boolean> {
    if (code !== "auth/credential-already-in-use" && code !== "auth/provider-already-linked") {
      return false
    }
    try {
      const account: User = await (other?.refresh() ?? refreshAccount())
      if (account.emailVerified || !account.signInMethods.includes("google.com")) return false
      await (other?.removeGoogle() ?? removeGoogle())
      return true
    } catch (e) {
      console.error(`Taking Google off failed: ${authErrorCode(e) ?? "unknown error"}`)
      return false
    }
  }

  $: otherGoogleText = `That Google account uses another email. Choose ${
    $page.data.streamerModeEnabled === true ? HIDDEN_TEXT : accountEmail
  }, or open the link we sent.`

  async function sendLink() {
    error = ""
    canSendLink = false
    try {
      await (newAccount?.account.sendVerificationLink() ?? sendVerificationLink())
      isLinkSent = true
      if (signedInUserId() === user.uid) rememberLinkSentTo(accountEmail)
      timers.setTimeout(() => (canSendLink = true), RESEND_DELAY_S * 1000)
    } catch (e) {
      console.error(e)
      error = signInErrorText(e)
      canSendLink = true
    }
  }

  /**
   * Moves on if the link was opened, or if the email was added or taken off elsewhere.
   *
   * @returns whether the email has to be taken off this account
   */
  async function checkEmail(): Promise<boolean> {
    const from: Step = step
    if (step === "verifyEmail" && mayBeMerged) await finishMerge()
    const account: User = await refreshAccount()
    // The player may have done something else meanwhile
    if (step !== from || (step === "addEmail" && isBusy)) return false
    if (newAccount !== undefined && account.email === undefined) {
      await checkNewAccount(newAccount)
      return false
    }
    const knownEmail: string | undefined = step === "addEmail" ? undefined : accountEmail
    if (hasVerifiedEmail(account) || account.email !== knownEmail) followAccount(account)
    return isAtRisk(account)
  }

  async function checkNewAccount(checked: NewAccount) {
    let isVerified: boolean
    try {
      isVerified = hasVerifiedEmail(await checked.account.refresh())
    } catch (e) {
      const code: string | undefined = authErrorCode(e)
      if (code !== "auth/user-not-found" && code !== "auth/user-token-expired") throw e
      // Deleted, or opened with Google by the owner of the address: signing in to it will tell
      isVerified = true
    }
    if (newAccount === checked && step === "verifyEmail" && isVerified) mergeNewAccount(checked)
  }

  async function checkEmailNow() {
    error = ""
    isBusy = true
    let mustTakeOff: boolean = false
    try {
      mustTakeOff = await checkEmail()
      if (step === "verifyEmail") error = "Not verified yet. Open the link in the email first."
    } catch (e) {
      console.error(e)
      error = signInErrorText(e)
    }
    isBusy = false
    if (mustTakeOff) takeOffUnverifiedEmail()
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
    const mustTakeOff: boolean = await checkEmail().catch((e) => {
      console.error(e)
      return false
    })
    isCheckingReturn = false
    // Not while the player verifies it with Google
    if (mustTakeOff && googleWindow === undefined) takeOffUnverifiedEmail()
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
        <p class="text-center [overflow-wrap:anywhere]">
          {#if earlierEmail !== undefined}
            Opened the link we sent to <b><PrivateText text={earlierEmail} /></b>? Type your
            password again to finish.
          {:else if isUnverifiedTakenOff}
            This email isn't verified yet. Type your password again to get a new link.
          {:else}
            You'll sign in with it instead of your phone number. Your games and settings stay.
          {/if}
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
            We sent a link to <b><PrivateText text={accountEmail} /></b>. Open it, then come back
            here to finish.
          {:else if !canSendLink}
            Sending a link to <b><PrivateText text={accountEmail} /></b>...
          {:else}
            Open the link sent to <b><PrivateText text={accountEmail} /></b>. If you didn't get one,
            tap "Send again".
          {/if}
        </p>
        {#if merged === "both"}
          <p>Your games are together now.</p>
        {:else if wasSomeoneElses}
          <p>
            Someone added your email to their account by mistake. We took it off. It's yours now.
          </p>
        {/if}
        {#if user.phoneNumber !== ""}
          <p>Until your email is verified, keep signing in with your phone number.</p>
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
            on:click={useAnotherEmail}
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
      {isGoogleProven}
      {mustSignInAgain}
      on:add={addFreedEmail}
      on:cancel={askForAnotherEmail}
      on:verify={verifyOtherAccount}
      typedPassword={password}
      {user}
    />
  {/key}
{:else if step === "lastStep"}
  <AccountScreen {error} title="One last step">
    <p class="text-center [overflow-wrap:anywhere]">
      {merged === "both"
        ? "Your games are together."
        : merged === "this"
        ? "The other account is deleted."
        : "Your email is verified."}
      Now add <b><PrivateText text={typedEmail.trim()} /></b> to this account.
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
      <TextButton disabled={isBusy} on:click={askForAnotherEmail}>Use another email</TextButton>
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
  <PhoneSignIn confirming={true} on:back={cancelChange} on:confirmed={retryChange} />
{:else}
  <AccountScreen title={step === "merged" ? "Your accounts are merged" : "Email verified"}>
    <p class="text-center [overflow-wrap:anywhere]">
      {#if step === "merged"}
        You can now sign in with <b><PrivateText text={accountEmail} /></b> and
        {password === otherPassword ? "the other account's password" : "the password you chose"}.
      {:else if password === otherPassword}
        From now on, sign in with <b><PrivateText text={accountEmail} /></b> and the other account's
        password.
      {:else}
        From now on, sign in with <b><PrivateText text={accountEmail} /></b>.
      {/if}
    </p>

    <svelte:fragment slot="buttons">
      <PlayfulButton enabled={!isBusy} extraClasses="w-full" on:click={finish} type="submit">
        Continue
      </PlayfulButton>
      {#if step === "verified"}
        <TextButton disabled={isBusy} on:click={changeWrongAddress}>
          Not your address? Change it in {accountPageName()}.
        </TextButton>
      {/if}
    </svelte:fragment>
  </AccountScreen>
{/if}
