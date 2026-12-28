<script lang="ts">
  /**
   * A ticket torn in two, without a signal: something couldn't be downloaded. It needs no other
   * file of the new look, as LoadFailed shows it when those may be what is missing.
   */
  /** In pixels. Its height follows. */
  export let width: number
  /** Its colour, a little apart from the page's. */
  export let paper: string = "#2a2b27"

  const LEFT: string =
    "M10 10L14 6L18 10L22 6L26 10L30 6L34 10L38 6L42 10L46 6L50 10L54 6L58 10L62 6L66 10L70 6L74 10L78 6L82 10L86 6L90 10L94 6L98 10L90 26L103 42L92 60L106 77L95 94L102 110L97.8 114L93.6 110L89.5 114L85.3 110L81.1 114L76.9 110L72.7 114L68.5 110L64.4 114L60.2 110L56 114L51.8 110L47.6 114L43.5 110L39.3 114L35.1 110L30.9 114L26.7 110L22.5 114L18.4 110L14.2 114L10 110L6 105.8L10 101.7L6 97.5L10 93.3L6 89.2L10 85L6 80.8L10 76.7L6 72.5L10 68.3L6 64.2L10 60L6 55.8L10 51.7L6 47.5L10 43.3L6 39.2L10 35L6 30.8L10 26.7L6 22.5L10 18.3L6 14.2L10 10z"
  const RIGHT: string =
    "M98 10L102.2 6L106.4 10L110.5 6L114.7 10L118.9 6L123.1 10L127.3 6L131.5 10L135.6 6L139.8 10L144 6L148.2 10L152.4 6L156.5 10L160.7 6L164.9 10L169.1 6L173.3 10L177.5 6L181.6 10L185.8 6L190 10L194 14.2L190 18.3L194 22.5L190 26.7L194 30.8L190 35L194 39.2L190 43.3L194 47.5L190 51.7L194 55.8L190 60L194 64.2L190 68.3L194 72.5L190 76.7L194 80.8L190 85L194 89.2L190 93.3L194 97.5L190 101.7L194 105.8L190 110L186 114L182 110L178 114L174 110L170 114L166 110L162 114L158 110L154 114L150 110L146 114L142 110L138 114L134 110L130 114L126 110L122 114L118 110L114 114L110 110L106 114L102 110L95 94L106 77L92 60L103 42L90 26z"
</script>

<svg aria-hidden="true" height={(width * 171) / 244} viewBox="-22 -14 244 171" {width}>
  <clipPath id="torn-left"><path d={LEFT} /></clipPath>
  <clipPath id="torn-right"><path d={RIGHT} /></clipPath>
  {#each [{ half: LEFT, clip: "torn-left", move: "translate(-14 8) rotate(-7 60 60)", line: "M110 19H19V101H110" }, { half: RIGHT, clip: "torn-right", move: "translate(14 8) rotate(7 140 60)", line: "M90 19H181V101H90" }] as { half, clip, move, line }}
    <g transform={move}>
      <path d={half} fill={paper} stroke="#cdbf98" stroke-linejoin="round" stroke-width="2.5" />
      <g clip-path="url(#{clip})">
        <path
          d="M66 52a48 48 0 0 1 68 0M79 66a30 30 0 0 1 42 0"
          fill="none"
          stroke="#f0cf86"
          stroke-linecap="round"
          stroke-width="7"
        />
        <circle cx="100" cy="85" fill="#f0cf86" r="7" />
        <path d={line} fill="none" opacity=".55" stroke="#cdbf98" stroke-width="1.5" />
      </g>
    </g>
  {/each}
</svg>

<style>
  svg {
    display: block;
  }
</style>
