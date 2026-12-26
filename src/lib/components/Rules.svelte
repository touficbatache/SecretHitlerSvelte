<script lang="ts">
  import About from "$lib/components/About.svelte"
  import ReadingWindow from "$lib/components/ReadingWindow.svelte"
  import type { GameType } from "$lib/game_data"

  export let open: boolean = false
  /** The size of the game being played, to point out its powers. */
  export let gameType: GameType | undefined = undefined

  /** The same window shows what the app is made from, and goes back to the rules. */
  export let isAbout: boolean = false

  // It always opens on the rules
  let wasOpen: boolean = open
  $: if (open !== wasOpen) {
    wasOpen = open
    if (open) isAbout = false
  }

  // The numbers on this page are the ones the server plays by: functions/src/engine/rules.ts in
  // its repository

  const teams: { players: number; liberals: number; fascists: number }[] = [
    { players: 5, liberals: 3, fascists: 1 },
    { players: 6, liberals: 4, fascists: 1 },
    { players: 7, liberals: 4, fascists: 2 },
    { players: 8, liberals: 5, fascists: 2 },
    { players: 9, liberals: 5, fascists: 3 },
    { players: 10, liberals: 6, fascists: 3 },
  ]

  /** The power each fascist policy gives, by the size of the game. */
  const powers: {
    gameType: GameType
    players: string
    steps: { policies: string; power: string }[]
  }[] = [
    {
      gameType: "fiveSix",
      players: "5 or 6 players",
      steps: [
        { policies: "3rd", power: "Policy peek" },
        { policies: "4th and 5th", power: "Execution" },
      ],
    },
    {
      gameType: "sevenEight",
      players: "7 or 8 players",
      steps: [
        { policies: "2nd", power: "Investigation" },
        { policies: "3rd", power: "Special election" },
        { policies: "4th and 5th", power: "Execution" },
      ],
    },
    {
      gameType: "nineTen",
      players: "9 or 10 players",
      steps: [
        { policies: "1st and 2nd", power: "Investigation" },
        { policies: "3rd", power: "Special election" },
        { policies: "4th and 5th", power: "Execution" },
      ],
    },
  ]
</script>

<ReadingWindow
  bind:open
  hasBack={isAbout}
  on:back={() => (isAbout = false)}
  title={isAbout ? "About this game" : "How to play"}
>
  {#if isAbout}
    <About />
  {:else}
    <p>
      Everyone gets a secret role. The liberals are the majority, but don't know who is who. The
      fascists know each other, and try to put Hitler in power without being found out.
    </p>

    <section class="flex flex-col gap-2">
      <h3>How to win</h3>
      <p>
        <strong>Liberals</strong> win when 5 liberal policies are enacted, or when Hitler is executed.
      </p>
      <p>
        <strong>Fascists</strong> win when 6 fascist policies are enacted, or when Hitler is elected
        Chancellor once 3 fascist policies are enacted.
      </p>
    </section>

    <section class="flex flex-col gap-2">
      <h3>The teams</h3>
      <table class="w-full table-fixed text-center">
        <tr>
          <th class="w-24 text-left" scope="row">Players</th>
          {#each teams as { players }}
            <th scope="col">{players}</th>
          {/each}
        </tr>
        <tr>
          <th class="text-left" scope="row">Liberals</th>
          {#each teams as { liberals }}
            <td>{liberals}</td>
          {/each}
        </tr>
        <tr>
          <th class="text-left" scope="row">Fascists</th>
          {#each teams as { fascists }}
            <td>{fascists}</td>
          {/each}
        </tr>
        <tr>
          <th class="text-left" scope="row">Hitler</th>
          <td colspan={teams.length}>1 in every game</td>
        </tr>
      </table>
      <p>
        Hitler plays with the fascists, who know who Hitler is. With 5 or 6 players, Hitler knows
        who the other fascist is. With 7 or more, Hitler doesn't know the fascists.
      </p>
    </section>

    <section class="flex flex-col gap-2">
      <h3>A turn</h3>
      <ol class="list-decimal flex flex-col gap-2 pl-5">
        <li>
          <strong>Nomination.</strong> Each turn, the next player becomes President. They choose a Chancellor.
        </li>
        <li>
          <strong>Vote.</strong> Everyone alive votes Ja (yes) or Nein (no). The government is elected
          if more than half vote Ja. A tie isn't enough.
        </li>
        <li>
          <strong>Policy.</strong> The President draws 3 policies, discards one in secret, and passes
          the other two to the Chancellor. The Chancellor discards one and enacts the other. Both can
          lie about the policies they had. There are 6 liberal and 11 fascist policies.
        </li>
        <li>
          <strong>Power.</strong> Some fascist policies give the President a power, which they must use
          before the next turn.
        </li>
      </ol>
    </section>

    <section class="flex flex-col gap-2">
      <h3>Election tracker</h3>
      <p>
        Each government that is voted down moves the tracker one step. At 3, the policy at the top
        of the pile is enacted. If it has a power, nobody gets it, and the term limits are lifted
        for the next election. The tracker goes back to 0 whenever a policy is enacted.
      </p>
    </section>

    <section class="flex flex-col gap-2">
      <h3>Term limits</h3>
      <p>
        The last President and the last Chancellor to be elected can't be chosen as Chancellor. With
        5 or fewer players alive, only the last Chancellor can't. Anyone alive can be President.
      </p>
    </section>

    <section class="flex flex-col gap-3">
      <h3>Presidential powers</h3>
      <p>They depend on the number of players, and on how many fascist policies are enacted:</p>
      <ul class="grid md:grid-cols-3 gap-3">
        {#each powers as { gameType: size, players, steps }}
          <li
            aria-current={size === gameType ? "true" : undefined}
            class="flex flex-col gap-1 p-3 border-2 rounded-lg {size === gameType
              ? 'border-red-fascist bg-red-fascist/20'
              : 'border-white/20'}"
          >
            <strong>{players}</strong>
            {#if size === gameType}
              <span class="text-sm">This game</span>
            {/if}
            <ul>
              {#each steps as { policies, power }}
                <li>{policies}: {power}</li>
              {/each}
            </ul>
          </li>
        {/each}
      </ul>
      <p>
        <strong>Policy peek:</strong> the President sees the next 3 policies of the pile.
      </p>
      <p>
        <strong>Investigation:</strong> the President sees which team a player is on, but not whether
        they are Hitler. A player can only be investigated once.
      </p>
      <p>
        <strong>Special election:</strong> the President chooses who is President next. The turns then
        go on in the usual order.
      </p>
      <p>
        <strong>Execution:</strong> the President executes a player, who can't vote or be elected any
        more. If it was Hitler, the liberals win. Otherwise, the player's role stays secret.
      </p>
    </section>

    <section class="flex flex-col gap-2">
      <h3>Veto</h3>
      <p>
        Once 5 fascist policies are enacted, the Chancellor can ask to discard both policies. If the
        President agrees, nothing is enacted and the election tracker moves one step. If not, the
        Chancellor must enact one of them.
      </p>
    </section>

    <a
      class="self-start underline"
      href="https://www.secrethitler.com/assets/Secret_Hitler_Rules.pdf"
      rel="noreferrer"
      target="_blank">Read the official rules</a
    >

    <div class="last pt-5 border-t border-white/20">
      <button class="underline" on:click={() => (isAbout = true)} type="button"
        >About this game</button
      >
    </div>
  {/if}
</ReadingWindow>

<style lang="postcss">
  h3 {
    @apply text-lg text-sh-yellow-500;
  }
  strong {
    @apply text-white;
  }
</style>
