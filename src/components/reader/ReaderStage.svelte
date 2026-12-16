<script lang="ts">
  export type StageVariant = 'cover' | 'end' | number;

  interface ReaderStageProps {
    readonly variant: StageVariant;
  }

  let { variant }: ReaderStageProps = $props();

  const isEnd = $derived(variant === 'end');
  const skyFill = $derived(isEnd ? 'var(--art-depth-evening)' : 'var(--art-depth-sky-top)');
  const meadowFill = $derived(isEnd ? 'var(--art-meadow-olive)' : 'var(--art-depth-mid)');
</script>

<!-- Shared 1600x1000 token-SVG placeholder stage. Focal shapes stay inside the
     centered 4:3 safe zone (x 200..1400) and text is supplied by HTML overlays. -->
<svg
  class="reader-stage-art"
  viewBox="0 0 1600 1000"
  preserveAspectRatio="xMidYMid slice"
  aria-hidden="true"
  focusable="false"
>
  <defs>
    <g id="rs-cloud">
      <ellipse cx="0" cy="0" rx="82" ry="32" fill="var(--art-meadow-cream)" />
      <circle cx="-40" cy="-18" r="32" fill="var(--art-meadow-cream)" />
      <circle cx="24" cy="-26" r="40" fill="var(--art-meadow-cream)" />
      <circle cx="64" cy="-8" r="24" fill="var(--art-meadow-cream)" />
    </g>

    <g id="rs-daisy">
      <ellipse cx="0" cy="-20" rx="9" ry="17" fill="var(--art-meadow-white)" />
      <ellipse
        cx="17"
        cy="-10"
        rx="9"
        ry="17"
        transform="rotate(60 17 -10)"
        fill="var(--art-meadow-white)"
      />
      <ellipse
        cx="17"
        cy="10"
        rx="9"
        ry="17"
        transform="rotate(120 17 10)"
        fill="var(--art-meadow-white)"
      />
      <ellipse
        cx="0"
        cy="20"
        rx="9"
        ry="17"
        transform="rotate(180 0 20)"
        fill="var(--art-meadow-white)"
      />
      <ellipse
        cx="-17"
        cy="10"
        rx="9"
        ry="17"
        transform="rotate(240 -17 10)"
        fill="var(--art-meadow-white)"
      />
      <ellipse
        cx="-17"
        cy="-10"
        rx="9"
        ry="17"
        transform="rotate(300 -17 -10)"
        fill="var(--art-meadow-white)"
      />
      <circle r="10" fill="var(--art-meadow-gold)" />
    </g>

    <g id="rs-butterfly">
      <ellipse
        cx="-20"
        cy="-10"
        rx="24"
        ry="18"
        transform="rotate(-28 -20 -10)"
        fill="var(--art-char-butterfly)"
      />
      <ellipse
        cx="20"
        cy="-10"
        rx="24"
        ry="18"
        transform="rotate(28 20 -10)"
        fill="var(--art-char-butterfly)"
      />
      <ellipse
        cx="-15"
        cy="11"
        rx="15"
        ry="11"
        transform="rotate(22 -15 11)"
        fill="var(--art-char-butterfly-deep)"
      />
      <ellipse
        cx="15"
        cy="11"
        rx="15"
        ry="11"
        transform="rotate(-22 15 11)"
        fill="var(--art-char-butterfly-deep)"
      />
      <ellipse cx="0" cy="2" rx="4" ry="15" fill="var(--art-char-eye)" opacity="0.7" />
      <path
        d="M -4 -12 Q -13 -24 -20 -26 M 4 -12 Q 13 -24 20 -26"
        fill="none"
        stroke="var(--art-char-eye)"
        stroke-width="2.5"
        stroke-linecap="round"
        opacity="0.55"
      />
    </g>

    <g id="rs-bluebird">
      <ellipse cx="0" cy="0" rx="26" ry="20" fill="var(--art-char-bluebird)" />
      <ellipse
        cx="-20"
        cy="6"
        rx="18"
        ry="10"
        transform="rotate(18 -20 6)"
        fill="var(--art-char-bluebird-deep)"
      />
      <circle cx="20" cy="-14" r="15" fill="var(--art-char-bluebird)" />
      <path d="M 33 -14 L 46 -10 L 33 -5 Z" fill="var(--art-meadow-gold)" />
      <circle cx="24" cy="-16" r="3" fill="var(--art-char-eye)" />
      <path d="M -22 -8 L -48 -2 L -24 8 Z" fill="var(--art-char-bluebird-deep)" />
    </g>

    <g id="rs-clover">
      <ellipse cx="0" cy="-18" rx="14" ry="17" fill="var(--art-meadow-clover)" />
      <ellipse cx="18" cy="0" rx="17" ry="14" fill="var(--art-meadow-leaf)" />
      <ellipse cx="0" cy="18" rx="14" ry="17" fill="var(--art-meadow-clover)" />
      <ellipse cx="-18" cy="0" rx="17" ry="14" fill="var(--art-meadow-leaf)" />
      <circle r="5" fill="var(--art-meadow-leaf-deep)" />
    </g>

    <g id="rs-snail">
      <ellipse cx="0" cy="10" rx="44" ry="9" fill="var(--art-light-shadow-soft)" opacity="0.28" />
      <ellipse cx="-2" cy="0" rx="36" ry="14" fill="var(--art-char-snail-body)" />
      <circle cx="-4" cy="-14" r="26" fill="var(--art-char-snail-shell)" />
      <path
        d="M -4 -14 C 8 -22 12 -6 0 -4 C -10 -2 -12 -16 -2 -18"
        fill="none"
        stroke="var(--art-char-snail-shell)"
        stroke-width="5"
        stroke-linecap="round"
      />
      <path
        d="M 26 2 Q 34 -8 38 -10 M 28 4 Q 40 0 44 -2"
        fill="none"
        stroke="var(--art-char-snail-body)"
        stroke-width="4"
        stroke-linecap="round"
      />
      <circle cx="38" cy="-11" r="2.5" fill="var(--art-char-eye)" />
    </g>

    <g id="rs-bell-flower">
      <path
        d="M 0 8 C -6 -30 4 -66 0 -98"
        fill="none"
        stroke="var(--art-meadow-leaf-deep)"
        stroke-width="8"
        stroke-linecap="round"
      />
      <ellipse
        cx="-18"
        cy="-34"
        rx="16"
        ry="8"
        transform="rotate(-30 -18 -34)"
        fill="var(--art-meadow-leaf)"
      />
      <path
        d="M -28 -124 Q 0 -152 28 -124 Q 30 -96 0 -86 Q -30 -96 -28 -124 Z"
        fill="var(--art-meadow-blue)"
      />
      <path
        d="M 0 -90 L 0 -76"
        fill="none"
        stroke="var(--art-meadow-gold)"
        stroke-width="6"
        stroke-linecap="round"
      />
    </g>

    <g id="rs-signpost">
      <rect x="-54" y="-200" width="108" height="38" rx="12" fill="var(--art-meadow-shell)" />
      <rect x="-40" y="-154" width="120" height="36" rx="12" fill="var(--art-meadow-shell)" />
      <rect x="-14" y="-196" width="28" height="206" rx="10" fill="var(--art-meadow-shell-deep)" />
      <path
        d="M -40 -188 H 40 M -26 -142 H 66"
        stroke="var(--art-light-highlight)"
        stroke-width="5"
        stroke-linecap="round"
        opacity="0.4"
      />
    </g>

    <g id="rs-basket">
      <path
        d="M -62 -34 L 62 -34 L 44 18 L -44 18 Z"
        fill="var(--art-meadow-shell)"
        stroke="var(--art-meadow-shell-deep)"
        stroke-width="6"
        stroke-linejoin="round"
      />
      <path
        d="M -52 -34 Q 0 -92 52 -34"
        fill="none"
        stroke="var(--art-meadow-shell-deep)"
        stroke-width="8"
        stroke-linecap="round"
      />
      <use href="#rs-daisy" transform="translate(-30 -40) scale(0.65)" />
      <use href="#rs-daisy" transform="translate(6 -52) scale(0.75)" />
      <use href="#rs-daisy" transform="translate(38 -38) scale(0.6)" />
    </g>

    <g id="rs-tree">
      <ellipse cx="0" cy="-4" rx="150" ry="30" fill="var(--art-light-shadow-soft)" opacity="0.28" />
      <path
        d="M -34 0 C -26 -90 -32 -150 -44 -232 L 36 -232 C 26 -150 32 -80 46 0 Z"
        fill="var(--art-meadow-shell-deep)"
      />
      <path
        d="M -30 -40 C -4 -120 -8 -170 -26 -224 L 4 -224 C 12 -150 16 -80 26 -36 Z"
        fill="var(--art-meadow-shell)"
        opacity="0.75"
      />
      <circle cx="-88" cy="-258" r="86" fill="var(--art-meadow-leaf-deep)" />
      <circle cx="74" cy="-276" r="96" fill="var(--art-meadow-leaf-deep)" />
      <circle cx="-12" cy="-330" r="104" fill="var(--art-meadow-leaf)" />
      <circle cx="-98" cy="-314" r="54" fill="var(--art-meadow-clover)" opacity="0.85" />
      <circle cx="78" cy="-342" r="60" fill="var(--art-meadow-leaf)" />
      <circle cx="-24" cy="-386" r="48" fill="var(--art-meadow-clover)" opacity="0.65" />
      <path
        d="M -150 -262 C -80 -300 20 -300 140 -270"
        fill="none"
        stroke="var(--art-light-highlight)"
        stroke-width="10"
        stroke-linecap="round"
        opacity="0.25"
      />
    </g>

    <g id="rs-tortoise">
      <ellipse cx="-10" cy="6" rx="105" ry="24" fill="var(--art-light-shadow-soft)" opacity="0.3" />
      <ellipse cx="-28" cy="-46" rx="86" ry="60" fill="var(--art-char-tortoise-shell-deep)" />
      <ellipse cx="-26" cy="-54" rx="74" ry="48" fill="var(--art-char-tortoise-shell)" />
      <path
        d="M -82 -54 Q -26 -108 32 -54 M -58 -84 L -58 -48 M -26 -102 L -26 -66 M 8 -84 L 8 -48"
        fill="none"
        stroke="var(--art-char-tortoise-shell-deep)"
        stroke-width="6"
        stroke-linecap="round"
        opacity="0.6"
      />
      <ellipse cx="14" cy="-38" rx="68" ry="30" fill="var(--art-char-tortoise-skin)" />
      <circle cx="78" cy="-64" r="31" fill="var(--art-char-tortoise-skin)" />
      <circle cx="88" cy="-72" r="5" fill="var(--art-char-eye)" />
      <circle cx="90" cy="-73" r="1.8" fill="var(--art-meadow-white)" />
      <path
        d="M 84 -54 Q 94 -48 104 -56"
        fill="none"
        stroke="var(--art-char-tortoise-skin-deep)"
        stroke-width="5"
        stroke-linecap="round"
      />
      <ellipse cx="-44" cy="2" rx="22" ry="15" fill="var(--art-char-tortoise-skin)" />
      <ellipse cx="34" cy="4" rx="22" ry="15" fill="var(--art-char-tortoise-skin)" />
    </g>

    <g id="rs-hare">
      <ellipse cx="0" cy="8" rx="62" ry="20" fill="var(--art-light-shadow-soft)" opacity="0.3" />
      <ellipse cx="-4" cy="-66" rx="50" ry="68" fill="var(--art-char-hare-fur)" />
      <ellipse cx="-18" cy="-58" rx="29" ry="47" fill="var(--art-char-hare-belly)" />
      <circle cx="12" cy="-150" r="39" fill="var(--art-char-hare-fur)" />
      <ellipse
        cx="-10"
        cy="-218"
        rx="14"
        ry="48"
        transform="rotate(-14 -10 -218)"
        fill="var(--art-char-hare-fur)"
      />
      <ellipse
        cx="-10"
        cy="-218"
        rx="6"
        ry="32"
        transform="rotate(-14 -10 -218)"
        fill="var(--art-char-hare-inner-ear)"
      />
      <ellipse
        cx="30"
        cy="-224"
        rx="14"
        ry="50"
        transform="rotate(10 30 -224)"
        fill="var(--art-char-hare-fur)"
      />
      <ellipse
        cx="30"
        cy="-224"
        rx="6"
        ry="33"
        transform="rotate(10 30 -224)"
        fill="var(--art-char-hare-inner-ear)"
      />
      <circle cx="25" cy="-155" r="5.5" fill="var(--art-char-eye)" />
      <circle cx="27" cy="-156.5" r="1.8" fill="var(--art-meadow-white)" />
      <circle cx="45" cy="-138" r="5.5" fill="var(--art-char-hare-nose)" />
      <path
        d="M 39 -128 Q 45 -122 51 -128"
        fill="none"
        stroke="var(--art-char-hare-fur-deep)"
        stroke-width="4"
        stroke-linecap="round"
      />
      <ellipse cx="-20" cy="-4" rx="25" ry="12" fill="var(--art-char-hare-fur)" />
      <ellipse cx="22" cy="-4" rx="25" ry="12" fill="var(--art-char-hare-fur)" />
    </g>
  </defs>

  <!-- Sky layer -->
  <g data-layer="sky" data-parallax="sky">
    <rect x="-160" y="-100" width="1920" height="1200" fill={skyFill} />
    {#if isEnd}
      <circle cx="800" cy="404" r="168" fill="var(--art-light-highlight)" opacity="0.45" />
      <circle cx="800" cy="404" r="88" fill="var(--art-meadow-buttercup)" />
    {:else}
      <circle cx="1190" cy="176" r="128" fill="var(--art-light-highlight)" opacity="0.5" />
      <circle cx="1180" cy="170" r="72" fill="var(--art-meadow-buttercup)" />
    {/if}
    <g opacity={isEnd ? 0.55 : 0.85}>
      <use href="#rs-cloud" transform="translate(360 214) scale(1.1)" />
      <use href="#rs-cloud" transform="translate(900 148) scale(0.78)" />
      <use href="#rs-cloud" transform="translate(1420 260) scale(0.6)" />
    </g>
  </g>

  <!-- Far meadow layer -->
  <g data-layer="far" data-parallax="far">
    <path
      d="M -160 612 C 130 520 360 560 600 600 C 880 646 1120 540 1400 560 C 1540 570 1680 620 1760 640 L 1760 1100 L -160 1100 Z"
      fill="var(--art-depth-far)"
    />
    <path
      d="M -160 670 C 120 610 360 648 620 672 C 920 700 1180 626 1460 654 C 1600 668 1700 690 1760 704 L 1760 1100 L -160 1100 Z"
      fill="var(--art-depth-far)"
      opacity="0.55"
    />
  </g>

  <!-- Middle meadow layer -->
  <g data-layer="mid" data-parallax="mid">
    <path
      d="M -160 696 C 140 626 420 654 680 686 C 980 722 1240 636 1520 666 C 1650 680 1720 706 1760 718 L 1760 1100 L -160 1100 Z"
      fill={meadowFill}
    />
    <path
      d="M 610 1100 C 730 920 590 820 760 726 C 860 672 880 590 810 520 L 880 520 C 960 600 936 690 848 752 C 736 832 862 930 820 1100 Z"
      fill="var(--art-meadow-path)"
    />
    <path
      d="M 760 1100 C 810 950 738 850 842 770 C 900 724 938 640 884 540 L 880 520 C 960 600 936 690 848 752 C 736 832 862 930 820 1100 Z"
      fill="var(--art-meadow-path-deep)"
      opacity="0.35"
    />
  </g>

  <!-- Cast and scene motifs (decorative art only; overlays never parallax) -->
  <g data-layer="cast" data-parallax="cast">
    {#if variant === 'cover'}
      <use href="#rs-tree" transform="translate(1320 700) scale(0.76)" />
      <use href="#rs-tortoise" transform="translate(920 802) scale(0.86)" />
      <use href="#rs-hare" transform="translate(1130 786) scale(0.9)" />
      <use href="#rs-daisy" transform="translate(830 822) scale(1.05)" />
      <use href="#rs-daisy" transform="translate(1230 828) scale(0.92)" />
      <use href="#rs-butterfly" transform="translate(1010 434) scale(1)" />
    {:else if variant === 'end'}
      <ellipse
        cx="800"
        cy="770"
        rx="320"
        ry="52"
        fill="var(--art-light-shadow-soft)"
        opacity="0.2"
      />
      <use href="#rs-tree" transform="translate(360 720) scale(0.95)" />
      <use href="#rs-tortoise" transform="translate(670 804) scale(0.8)" />
      <use href="#rs-hare" transform="translate(850 796) scale(0.86)" />
      <use href="#rs-daisy" transform="translate(1040 822) scale(0.95)" />
      <use href="#rs-clover" transform="translate(520 822) scale(1)" />
      <g fill="var(--art-light-highlight)" opacity="0.75">
        <circle cx="980" cy="470" r="5" />
        <circle cx="1060" cy="540" r="4" />
        <circle cx="640" cy="500" r="4" />
        <circle cx="1160" cy="620" r="3" />
      </g>
    {:else if variant === 1}
      <use href="#rs-tree" transform="translate(1230 692) scale(0.72)" />
      <use href="#rs-tortoise" transform="translate(630 808) scale(0.82)" />
      <use href="#rs-hare" transform="translate(900 794) scale(0.88)" />
      <use href="#rs-butterfly" transform="translate(770 450) scale(0.95)" />
      <use href="#rs-daisy" transform="translate(1040 820) scale(1)" />
      <use href="#rs-daisy" transform="translate(560 836) scale(0.8)" />
      <use href="#rs-clover" transform="translate(470 822) scale(0.9)" />
    {:else if variant === 2}
      <use href="#rs-tree" transform="translate(1220 700) scale(0.7)" />
      <use href="#rs-signpost" transform="translate(1010 792) scale(0.9)" />
      <use href="#rs-bluebird" transform="translate(1010 588) scale(0.95)" />
      <use href="#rs-tortoise" transform="translate(610 812) scale(0.82)" />
      <use href="#rs-hare" transform="translate(860 796) scale(0.86)" />
      <use href="#rs-daisy" transform="translate(1180 824) scale(0.9)" />
    {:else if variant === 3}
      <use href="#rs-tree" transform="translate(1240 700) scale(0.68)" />
      <path
        d="M 760 620 Q 850 570 936 606 M 782 670 Q 856 636 922 664"
        fill="none"
        stroke="var(--art-meadow-white)"
        stroke-width="10"
        stroke-linecap="round"
        opacity="0.6"
      />
      <use href="#rs-tortoise" transform="translate(570 818) scale(0.8)" />
      <use href="#rs-hare" transform="translate(960 724) rotate(-10) scale(0.8)" />
      <use href="#rs-daisy" transform="translate(1120 814) scale(0.9)" />
      <use href="#rs-daisy" transform="translate(1180 832) scale(1.05)" />
      <use href="#rs-daisy" transform="translate(1232 812) scale(0.8)" />
    {:else if variant === 4}
      <ellipse cx="1120" cy="760" rx="300" ry="62" fill="var(--art-light-dapple)" opacity="0.35" />
      <use href="#rs-tree" transform="translate(1120 742) scale(1.18)" />
      <use href="#rs-tortoise" transform="translate(560 812) scale(0.78)" />
      <use href="#rs-hare" transform="translate(880 804) scale(0.9)" />
      <use href="#rs-clover" transform="translate(730 816) scale(1)" />
      <ellipse
        cx="990"
        cy="560"
        rx="12"
        ry="7"
        transform="rotate(-24 990 560)"
        fill="var(--art-meadow-leaf)"
      />
      <ellipse
        cx="1050"
        cy="630"
        rx="11"
        ry="6"
        transform="rotate(18 1050 630)"
        fill="var(--art-meadow-clover)"
      />
      <ellipse
        cx="960"
        cy="668"
        rx="10"
        ry="6"
        transform="rotate(-12 960 668)"
        fill="var(--art-meadow-leaf)"
      />
      <g fill="var(--art-light-highlight)" opacity="0.7">
        <circle cx="980" cy="500" r="4" />
        <circle cx="1030" cy="528" r="3" />
      </g>
    {:else if variant === 5}
      <ellipse cx="1080" cy="762" rx="290" ry="58" fill="var(--art-light-dapple)" opacity="0.32" />
      <use href="#rs-tree" transform="translate(1080 744) scale(1.12)" />
      <use href="#rs-tortoise" transform="translate(560 812) scale(0.78)" />
      <use href="#rs-hare" transform="translate(880 800) scale(0.88)" />
      <ellipse cx="720" cy="808" rx="78" ry="20" fill="var(--art-meadow-leaf-deep)" />
      <use href="#rs-snail" transform="translate(720 792) scale(1.05)" />
      <use href="#rs-butterfly" transform="translate(520 432) scale(0.9)" />
    {:else if variant === 6}
      <use href="#rs-tree" transform="translate(1260 710) scale(0.68)" />
      <rect x="1110" y="556" width="22" height="236" rx="11" fill="var(--art-meadow-shell-deep)" />
      <rect x="1318" y="556" width="22" height="236" rx="11" fill="var(--art-meadow-shell-deep)" />
      <path
        d="M 1121 580 Q 1225 628 1329 580"
        fill="none"
        stroke="var(--art-meadow-blossom)"
        stroke-width="8"
        stroke-linecap="round"
      />
      <use href="#rs-bell-flower" transform="translate(970 806) scale(1.05)" />
      <use href="#rs-tortoise" transform="translate(620 812) scale(0.78)" />
      <use href="#rs-hare" transform="translate(880 764) scale(0.86)" />
    {:else if variant === 7}
      <use href="#rs-tree" transform="translate(1270 706) scale(0.66)" />
      <rect x="1080" y="566" width="22" height="226" rx="11" fill="var(--art-meadow-shell-deep)" />
      <rect x="1310" y="566" width="22" height="226" rx="11" fill="var(--art-meadow-shell-deep)" />
      <path
        d="M 1091 590 Q 1206 644 1321 590"
        fill="none"
        stroke="var(--art-meadow-blossom)"
        stroke-width="8"
        stroke-linecap="round"
      />
      <use href="#rs-tortoise" transform="translate(880 810) scale(0.84)" />
      <use href="#rs-hare" transform="translate(1060 800) scale(0.86)" />
      <use href="#rs-basket" transform="translate(1220 812) scale(0.9)" />
      <g fill="var(--art-meadow-blossom)">
        <ellipse cx="1010" cy="592" rx="10" ry="6" transform="rotate(-20 1010 592)" />
        <ellipse cx="1140" cy="620" rx="9" ry="6" transform="rotate(24 1140 620)" />
        <ellipse cx="1260" cy="598" rx="10" ry="6" transform="rotate(-16 1260 598)" />
        <ellipse cx="720" cy="700" rx="8" ry="5" transform="rotate(12 720 700)" />
      </g>
      <g fill="var(--art-light-highlight)" opacity="0.8">
        <circle cx="1000" cy="700" r="5" />
        <circle cx="1180" cy="720" r="4" />
        <circle cx="760" cy="640" r="4" />
      </g>
    {:else if variant === 8}
      <use href="#rs-tree" transform="translate(1210 692) scale(0.78)" />
      <use href="#rs-tortoise" transform="translate(640 810) scale(0.84)" />
      <use href="#rs-hare" transform="translate(880 800) scale(0.9)" />
      <use href="#rs-clover" transform="translate(760 830) scale(1.2)" />
      <use href="#rs-butterfly" transform="translate(980 468) scale(0.82)" />
      <g fill="var(--art-light-highlight)" opacity="0.75">
        <circle cx="720" cy="650" r="5" />
        <circle cx="900" cy="620" r="4" />
        <circle cx="1040" cy="700" r="4" />
      </g>
    {/if}
  </g>

  <!-- Foreground framing foliage and blossoms outside the focal safe zone -->
  <g data-layer="foreground" data-parallax="foreground">
    <path
      d="M -160 1100 L -160 812 C -40 836 46 908 112 982 C 188 902 268 882 332 902 L 392 1100 Z"
      fill="var(--art-depth-foreground)"
    />
    <path
      d="M 1760 1100 L 1760 794 C 1640 822 1540 890 1470 964 C 1400 910 1340 890 1280 912 L 1208 1100 Z"
      fill="var(--art-depth-foreground)"
    />
    <use href="#rs-daisy" transform="translate(150 842) scale(1.15)" />
    <use href="#rs-daisy" transform="translate(62 884) scale(0.9)" />
    <use href="#rs-daisy" transform="translate(1480 826) scale(1.1)" />
    <use href="#rs-daisy" transform="translate(1560 874) scale(0.9)" />
  </g>

  <!-- Light atmosphere layer: restrained ambient drift stays inside the SVG art -->
  <g data-layer="light-atmosphere" data-parallax="light-atmosphere">
    <g data-ambient-drift>
      <polygon
        points="-120,-80 520,-80 1120,1080 520,1100"
        fill="var(--art-light-sunbeam)"
        opacity="0.14"
      />
    </g>
    {#if isEnd}
      <rect
        x="-160"
        y="-100"
        width="1920"
        height="1200"
        fill="var(--art-depth-overlay)"
        opacity="0.14"
      />
    {/if}
  </g>
</svg>

<style>
  .reader-stage-art {
    display: block;
    height: 100%;
    width: 100%;
  }
</style>
