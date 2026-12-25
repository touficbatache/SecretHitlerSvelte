<script lang="ts">
  /** How the player's team wins or loses. Each way comes in after the other. */
  import { onMount } from "svelte"

  import Card from "$lib/design/Card.svelte"
  import type { Character } from "$lib/design/characters"
  import Seat from "$lib/design/Seat.svelte"
  import type { PlayerRole } from "$lib/player"
  import type { IntroFascist } from "$lib/teams"
  import { createTimers, type Timers } from "$lib/timers"

  export let role: PlayerRole | undefined
  export let fascists: readonly IntroFascist[]
  /** How the team loses, rather than how it wins. */
  export let isLosing: boolean

  interface Section {
    /** A line each. */
    lines: string[]
    picture: "team" | "liberal" | "fascist" | "killed" | "elected"
  }

  const timers: Timers = createTimers()
  const isLiberal: boolean = role === "liberal"

  const WINS: Section[] = isLiberal
    ? [
        { lines: ["To win, enact 5 liberal policies"], picture: "liberal" },
        { lines: ["Or kill the Secret Hitler"], picture: "killed" },
      ]
    : [
        {
          lines: [
            role === "fascist" ? "Hitler plays for your team" : "You play for the fascist team",
          ],
          picture: "team",
        },
        { lines: ["To win, enact 6 fascist policies"], picture: "fascist" },
        {
          lines: [
            role === "fascist" ? "Or elect Hitler as Chancellor" : "Or be elected as Chancellor",
            "after 3+ Fascist policies are on the board",
          ],
          picture: "elected",
        },
      ]
  const LOSSES: Section[] = isLiberal
    ? [
        { lines: ["You lose if 6 fascist policies are enacted"], picture: "fascist" },
        {
          lines: ["Or if Hitler is elected Chancellor", "(with 3+ Fascist policies on the board)"],
          picture: "elected",
        },
      ]
    : [
        { lines: ["You lose if 5 liberal policies are enacted"], picture: "liberal" },
        {
          lines: [`Or if ${role === "hitler" ? "you are" : "Hitler is"} killed`],
          picture: "killed",
        },
      ]

  const sections: Section[] = isLosing ? LOSSES : WINS
  let visibleCount: number = 0

  function characterOf({ picture }: IntroFascist): Character {
    return picture as Character
  }

  onMount(async () => {
    await timers.sleep(1000)
    while (visibleCount < sections.length) {
      visibleCount++
      await timers.sleep(isLiberal ? 4000 : 3000)
    }
  })
</script>

<div class="sections" class:three={sections.length > 2}>
  {#each sections as { lines, picture }, index}
    <section class:shown={index < visibleCount}>
      <p class="ts">
        {#each lines as line}<span>{line}</span>{/each}
      </p>
      {#if picture === "team"}
        <div class="team">
          {#each fascists as fascist (fascist.picture)}
            <Seat
              character={characterOf(fascist)}
              colour="red"
              isNameHidden={fascist.name === undefined}
              name={fascist.name ?? ""}
              size={66}
            />
          {/each}
        </div>
      {:else if picture === "liberal" || picture === "fascist"}
        <div class="fan">
          {#each [...Array(picture === "liberal" ? 5 : 6).keys()] as card (card)}
            <Card kind="policy-{picture}" width="var(--P)" />
          {/each}
        </div>
      {:else}
        <Seat
          character="hitler"
          colour="red"
          isExecuted={picture === "killed"}
          plate={picture === "elected" ? "Chancellor" : undefined}
          size={sections.length > 2 ? 84 : 130}
        />
      {/if}
    </section>
  {/each}
</div>

<style>
  .sections {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    width: 100%;
  }
  section {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: clamp(8px, 2dvh, 18px);
    opacity: 0;
    transition: opacity 1s;
  }
  .shown {
    opacity: 1;
  }
  p {
    margin: 0;
    font-size: min(18px, 4.3vw);
    line-height: 1.35;
  }
  span {
    display: block;
  }
  .team {
    display: flex;
    justify-content: center;
    gap: 12px;
  }
  /* a hand of cards, one over the other */
  .fan {
    --P: min(66px, 16vw, 11dvh);
    display: flex;
  }
  .fan > :global(.card + .card) {
    margin-left: calc(var(--P) * -0.2);
  }

  @media (min-width: 900px) and (orientation: landscape) {
    .sections {
      flex-direction: row;
      max-width: 1200px;
    }
    p {
      font-size: min(24px, 1.95vw);
    }
    .fan {
      --P: min(100px, 6vw);
    }
    .three p {
      font-size: min(21px, 1.5vw);
    }
    .three .fan {
      --P: min(66px, 4.6vw);
    }
  }
  /* a large screen: the players grow with the rest */
  @media (min-width: 1200px) and (orientation: landscape) {
    .team,
    section > :global(.seat) {
      zoom: 1.3;
    }
  }
</style>
