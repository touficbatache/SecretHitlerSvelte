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

  /** The sizes of game, as the columns of the powers' table. */
  const sizes: { gameType: GameType; players: string }[] = [
    { gameType: "fiveSix", players: "5 or 6 players" },
    { gameType: "sevenEight", players: "7 or 8 players" },
    { gameType: "nineTen", players: "9 or 10 players" },
  ]

  /** The power each fascist policy gives, in the order of `sizes`. */
  const powers: { policy: string; bySize: string[] }[] = [
    { policy: "1st", bySize: ["–", "–", "Investigation"] },
    { policy: "2nd", bySize: ["–", "Investigation", "Investigation"] },
    { policy: "3rd", bySize: ["Policy peek", "Special election", "Special election"] },
    { policy: "4th", bySize: ["Execution", "Execution", "Execution"] },
    { policy: "5th", bySize: ["Execution", "Execution", "Execution"] },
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
      At the start of the game, each player gets a secret role: liberal, fascist, or Hitler. The
      liberals are the majority, but don't know who is who. The fascists know each other, and try to
      put Hitler in power without being found out.
    </p>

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
        Hitler plays with the fascists, who always know who he is. With 5 or 6 players, Hitler also
        knows his fascist teammate. With 7 or more, Hitler doesn't know the fascists.
      </p>
    </section>

    <section class="flex flex-col gap-2">
      <h3>How to win</h3>
      <p>
        <strong>Liberals</strong> win when their board is filled, meaning 5 liberal policies are enacted.
        They can also win if Hitler is executed, once a President is granted that power.
      </p>
      <p>
        <strong>Fascists</strong> win when their board is filled, meaning 6 fascist policies are enacted.
        They can also win with less: once 3 fascist policies are on the board, electing Hitler as Chancellor
        in any round wins the game.
      </p>
    </section>

    <section class="flex flex-col gap-2">
      <h3>Gameplay</h3>
      <p>The game is played in rounds.</p>
      <ol class="list-decimal flex flex-col gap-2 pl-5">
        <li>
          <strong>Government formation.</strong> Each round, the next player becomes President, and chooses
          a Chancellor.
        </li>
        <li>
          <strong>Voting.</strong> Everyone alive votes yes or no on this government. It is elected if
          more than half vote yes. A tie isn't enough.
        </li>
        <li>
          <strong>Legislation.</strong> If the election succeeds, the President draws 3 policies, discards
          one in secret, and passes the other two to the Chancellor. The Chancellor discards one in secret,
          and enacts the other. Both can lie about the policies they had. There are 6 liberal and 11
          fascist policies in total.
        </li>
        <li>
          <strong>Power.</strong> Some fascist policies give the President a power. We'll get to those
          later.
        </li>
      </ol>
    </section>

    <section class="flex flex-col gap-2">
      <h3>Term limits</h3>
      <p>
        In every round, with 5 or fewer players alive, the last elected Chancellor can't be chosen
        as Chancellor again. With 6 or more players alive, neither the last elected President nor
        the last elected Chancellor can be chosen as Chancellor. Anyone alive can be President.
      </p>
    </section>

    <section class="flex flex-col gap-2">
      <h3>Election tracker</h3>
      <p>
        Each time a government is voted down, the tracker moves one step. At 3, the policy at the
        top of the pile is enacted by itself. If that policy comes with a power, nobody gets it. The
        term limits are also lifted for the next election.
      </p>
      <p>The tracker goes back to 0 whenever a policy is enacted.</p>
    </section>

    <section class="flex flex-col gap-3">
      <h3>Presidential powers</h3>
      <p>
        Powers depend on the number of players at the start of the game, and on how many fascist
        policies are enacted. The President must use the power before the next round.
      </p>
      <table class="power-table w-full md:table-fixed text-center">
        <tr>
          <th class="md:w-32 text-left" scope="col">Fascist policy</th>
          {#each sizes as { gameType: size, players }}
            <th
              aria-current={size === gameType ? "true" : undefined}
              class:of-game={size === gameType}
              scope="col"
            >
              {players}
              {#if size === gameType}
                <small class="block">This game</small>
              {/if}
            </th>
          {/each}
        </tr>
        {#each powers as { policy, bySize }}
          <tr>
            <th class="text-left" scope="row">{policy}</th>
            {#each bySize as power, index}
              <td class:of-game={sizes[index].gameType === gameType}>{power}</td>
            {/each}
          </tr>
        {/each}
      </table>
      <ul class="flex flex-col gap-2 pl-5 list-disc">
        <li>
          <strong>Policy peek:</strong> the President sees the next 3 policies of the pile.
        </li>
        <li>
          <strong>Investigation:</strong> the President sees which team a player is on, but not whether
          they are Hitler. Each player can only be investigated once.
        </li>
        <li>
          <strong>Special election:</strong> the President chooses who is President in the next round.
          After that, the usual order continues.
        </li>
        <li>
          <strong>Execution:</strong> the President executes a player, who can't vote or be elected any
          more. If it was Hitler, the liberals win. Otherwise, the player's role stays secret.
        </li>
      </ul>
    </section>

    <section class="flex flex-col gap-2">
      <h3>Veto</h3>
      <p>
        Once 5 fascist policies are enacted, the Chancellor can ask to discard both policies instead
        of enacting one. If the President agrees, nothing is enacted, and the election tracker moves
        one step. If the President refuses, the Chancellor must enact one of the two.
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
  /* On the narrowest phones, "Investigation" twice in a row only fits in small letters */
  .power-table {
    font-size: min(14px, 3.6vw);
    line-height: 1.4;
  }
  .power-table :is(th, td) {
    @apply px-0.5 md:px-1 py-1.5;
  }
  @media (min-width: 768px) {
    .power-table {
      font-size: 16px;
    }
  }
  /* The powers of the game being played */
  .of-game {
    @apply bg-red-fascist/30 text-white;
  }
</style>
