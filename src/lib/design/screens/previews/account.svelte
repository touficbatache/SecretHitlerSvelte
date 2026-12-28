<script lang="ts">
  /**
   * My account: /design/account, with ?wins= and ?name= like /design/home, and ?streamer. What its other steps are
   * made of: ?step=code, ?step=checking or ?step=merge.
   */
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import PinInput from "$lib/components/PinInput.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import PrivateText from "$lib/components/PrivateText.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import AccountSteps from "$lib/design/screens/AccountSteps.svelte"
  import Home from "$lib/design/screens/previews/home.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
  import { cleanNickname, nicknameProblem } from "$lib/nickname"

  const query: URLSearchParams = new URLSearchParams(window.location.search)
  const step: string | null = query.get("step")
  const isStreaming: boolean = query.has("streamer")
  const wins: string = query.get("wins") ?? "7,5"
  const [liberal, fascist]: number[] = wins.split(",").map(Number)
  let name: string = query.get("name") ?? "vivi"

  /** With the texts of the app: "x" is refused, as too short. */
  async function saveName(nickname: string): Promise<string> {
    const problem: string | undefined = nicknameProblem(cleanNickname(nickname), undefined)
    if (problem === undefined) name = cleanNickname(nickname)
    return problem ?? ""
  }

  let pin: string = "281"
</script>

<div class="contents" inert><Home /></div>
<AccountSteps
  account={{
    name,
    wins: wins.includes(",") ? { liberal, fascist } : undefined,
    areWinsLoading: wins === "loading",
    email: "vivi@example.com",
    phone: "+1 555 010 0199",
    hasPassword: true,
    isStreaming,
  }}
  isFirst={step === null}
  on:back={() => openPreview("account")}
  on:choose={({ detail }) => detail === "history" && openPreview("history")}
  on:close={() => openPreview("home")}
  {saveName}
>
  {#if step === "code"}
    <AccountScreen
      error="Wrong code. Try again."
      hasBack
      on:back={() => openPreview("home")}
      title="Enter OTP for +1 555 010 0199"
    >
      <PinInput activeClass="" inactiveClass="" bind:pin />
      <svelte:fragment slot="buttons">
        <PlayfulButton enabled={pin.length === 6} extraClasses="w-full" type="submit"
          >Sign in</PlayfulButton
        >
      </svelte:fragment>
    </AccountScreen>
  {:else if step === "checking"}
    <AccountScreen title="Checking your email...">
      <div class="flex justify-center py-4"><PlayfulSpinner color="#fff" /></div>
    </AccountScreen>
  {:else if step === "merge"}
    <AccountScreen title="Put your two accounts together?">
      <div class="flex flex-col gap-3 text-center">
        <p class="[overflow-wrap:anywhere]">
          The games of <b><PrivateText isHidden={isStreaming} text="phishman@example.com" /></b> come
          here.
        </p>
      </div>
      <svelte:fragment slot="buttons">
        <PlayfulButton size="small" type="submit">Put them together</PlayfulButton>
        <TextButton on:click={() => openPreview("home")}>Cancel</TextButton>
      </svelte:fragment>
    </AccountScreen>
  {/if}
</AccountSteps>
