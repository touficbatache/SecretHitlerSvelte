<script lang="ts">
  /** ?team=fascist, ?of=chancellor, wait, veto or peek. A tap on a card asks "Are you sure?". */
  import { page } from "$app/stores"
  import PolicyMove from "$lib/design/screens/PolicyMove.svelte"
  import { somebody } from "$lib/design/screens/previews/players"
  import type { Player } from "$lib/player"

  $: query = $page.url.searchParams
  $: of = query.get("of") ?? "president"
  $: isLiberal = query.get("team") !== "fascist"

  const rim: Player = somebody("rim", "liberal_6", { self: true })
  const seif: Player = somebody("seif", "liberal_5")
  let chosenIndex: number | undefined

  const TITLES: Record<string, string> = {
    president: "Choose 1 policy to discard",
    chancellor: "Choose 1 policy to discard",
    wait: "The President is discarding 1 policy",
    veto: "Your Chancellor is seeking a Veto",
    peek: "Swipe and peek at the next 3 policies",
  }
  const HANDS: Record<string, string[]> = {
    president: ["fascist", "liberal", "fascist"],
    chancellor: ["liberal", "fascist"],
    wait: ["", "", ""],
    veto: ["fascist", "fascist"],
    peek: ["fascist", "liberal", "fascist"],
  }
</script>

<PolicyMove
  canChoose={of === "president" || of === "chancellor"}
  cards={HANDS[of]}
  chancellor={of === "peek" ? undefined : seif}
  {chosenIndex}
  hasCaptions={of !== "wait" && of !== "veto"}
  heading={of === "peek" ? undefined : "Your Government"}
  isSwiped={of === "peek"}
  on:back={() => (chosenIndex = undefined)}
  on:choose={({ detail }) => (chosenIndex = detail)}
  outcome={of === "chancellor" ? "enact" : "pass"}
  president={rim}
  team={of === "wait" ? undefined : isLiberal ? "liberal" : "fascist"}
  text={of === "president" ? "The remaining 2 will go to your Chancellor" : ""}
  title={TITLES[of]}
  visibleRolePlayerIds={["rim"]}
>
  <svelte:fragment slot="note">
    {#if of === "chancellor"}
      The President handed you 2 policies, you have to discard one and enact the other or you can
      ask for a veto
    {:else if of === "president"}
      Next, your Chancellor will choose which policy to enact
    {/if}
  </svelte:fragment>
  <svelte:fragment slot="actions">
    {#if of === "chancellor"}
      <button class="btn dark" type="button"><span class="e">Ask for Veto</span></button>
    {:else if of === "veto"}
      <button class="btn dark" type="button"><span class="e">Reject</span></button>
      <button class="btn green" type="button"><span class="e">Accept veto</span></button>
    {:else if of === "peek"}
      <button class="btn green" type="button"><span class="e">Done</span></button>
    {/if}
  </svelte:fragment>
</PolicyMove>
