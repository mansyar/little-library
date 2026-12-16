<!-- Decorative sunlit reading-nook placeholder: paper wall, morning sunbeam,
     honey-oak shelf, terracotta plant, bookend and quiet future shelf space. -->
<svg
  class="library-nook"
  viewBox="0 0 1600 1000"
  preserveAspectRatio="xMidYMid slice"
  aria-hidden="true"
  focusable="false"
>
  <rect width="1600" height="1000" fill="var(--art-meadow-paper)" />
  <g data-layer="sky" data-parallax="sky">
    <ellipse cx="300" cy="180" rx="360" ry="260" fill="var(--art-light-highlight)" opacity="0.34" />
    <ellipse cx="1210" cy="420" rx="460" ry="320" fill="var(--art-light-highlight)" opacity="0.2" />
  </g>

  <g data-layer="light-atmosphere" data-parallax="light-atmosphere">
    <g class="library-nook__beam">
      <polygon
        points="-120,-80 420,-80 1040,880 420,1050"
        fill="var(--art-light-sunbeam)"
        opacity="0.42"
      />
      <polygon
        points="120,-80 300,-80 860,900 610,980"
        fill="var(--art-light-highlight)"
        opacity="0.32"
      />
    </g>
    <ellipse cx="560" cy="690" rx="360" ry="70" fill="var(--art-light-highlight)" opacity="0.28" />

    <g fill="var(--art-light-highlight)" opacity="0.55">
      <circle cx="420" cy="180" r="5" />
      <circle cx="520" cy="300" r="4" />
      <circle cx="610" cy="440" r="6" />
      <circle cx="330" cy="420" r="4" />
      <circle cx="470" cy="540" r="3" />
      <circle cx="700" cy="220" r="4" />
    </g>
  </g>

  <rect x="0" y="940" width="1600" height="60" fill="var(--art-meadow-paper-deep)" opacity="0.7" />

  <!-- Honey-oak shelf plank with soft cool cast shadow -->
  <g data-layer="mid" data-parallax="mid">
    <rect
      x="196"
      y="836"
      width="1250"
      height="44"
      rx="22"
      fill="var(--art-light-shadow-soft)"
      opacity="0.24"
    />
    <rect x="176" y="786" width="1288" height="72" rx="26" fill="var(--art-meadow-shell)" />
    <rect
      x="196"
      y="786"
      width="1248"
      height="20"
      rx="10"
      fill="var(--art-light-highlight)"
      opacity="0.48"
    />
    <rect
      x="210"
      y="846"
      width="1220"
      height="12"
      rx="6"
      fill="var(--art-meadow-shell-deep)"
      opacity="0.72"
    />
    <path
      d="M 300 808 C 520 798 780 816 1040 806 M 420 832 C 660 824 900 836 1200 828"
      fill="none"
      stroke="var(--art-meadow-shell-deep)"
      stroke-width="5"
      stroke-linecap="round"
      opacity="0.22"
    />

    <!-- Quiet shelf space for future books (subtle shelf mark, no baked text) -->
    <g opacity="0.4">
      <rect x="1010" y="760" width="242" height="10" rx="5" fill="var(--art-light-shadow-soft)" />
      <rect x="1010" y="786" width="242" height="16" rx="8" fill="var(--art-light-shadow-soft)" />
    </g>
  </g>

  <!-- Terracotta plant, left foreground -->
  <g data-layer="foreground" data-parallax="foreground">
    <ellipse
      cx="172"
      cy="946"
      rx="140"
      ry="24"
      fill="var(--art-light-shadow-soft)"
      opacity="0.28"
    />
    <path
      d="M 86 846 C 104 900 118 940 134 946 L 218 946 C 234 940 246 900 262 846 Z"
      fill="var(--art-meadow-terracotta)"
    />
    <rect x="70" y="820" width="208" height="40" rx="20" fill="var(--art-meadow-terracotta)" />
    <rect
      x="84"
      y="826"
      width="180"
      height="10"
      rx="5"
      fill="var(--art-light-highlight)"
      opacity="0.4"
    />
    <path
      d="M 172 826 C 164 720 150 610 128 500 M 174 826 C 180 700 206 590 248 470 M 170 826 C 148 750 108 700 54 664"
      fill="none"
      stroke="var(--art-meadow-leaf-deep)"
      stroke-width="10"
      stroke-linecap="round"
    />
    <ellipse
      cx="96"
      cy="540"
      rx="46"
      ry="92"
      transform="rotate(-28 96 540)"
      fill="var(--art-meadow-leaf-deep)"
    />
    <ellipse
      cx="204"
      cy="486"
      rx="48"
      ry="98"
      transform="rotate(24 204 486)"
      fill="var(--art-meadow-leaf)"
    />
    <ellipse
      cx="268"
      cy="592"
      rx="40"
      ry="86"
      transform="rotate(42 268 592)"
      fill="var(--art-meadow-leaf-deep)"
    />
    <ellipse
      cx="52"
      cy="664"
      rx="38"
      ry="76"
      transform="rotate(64 52 664)"
      fill="var(--art-meadow-clover)"
    />
    <ellipse
      cx="126"
      cy="646"
      rx="34"
      ry="74"
      transform="rotate(-12 126 646)"
      fill="var(--art-meadow-leaf)"
    />
    <path
      d="M 96 540 L 86 458 M 204 486 L 198 400 M 268 592 L 294 528 M 52 664 L 20 618 M 126 646 L 118 584"
      fill="none"
      stroke="var(--art-light-highlight)"
      stroke-width="5"
      stroke-linecap="round"
      opacity="0.4"
    />
  </g>

  <!-- Wooden bookend and leafy sprig, right side of the shelf -->
  <g data-layer="foreground" data-parallax="foreground">
    <path
      d="M 1282 786 L 1312 664 C 1318 644 1340 640 1352 654 L 1372 786 Z"
      fill="var(--art-meadow-shell)"
    />
    <rect x="1362" y="742" width="74" height="44" rx="16" fill="var(--art-meadow-shell)" />
    <rect
      x="1286"
      y="778"
      width="154"
      height="14"
      rx="7"
      fill="var(--art-meadow-shell-deep)"
      opacity="0.5"
    />
    <rect
      x="1304"
      y="666"
      width="16"
      height="110"
      rx="8"
      fill="var(--art-light-highlight)"
      opacity="0.32"
    />
    <path
      d="M 1404 760 C 1424 720 1444 704 1470 690 M 1420 742 C 1396 708 1370 700 1346 700"
      fill="none"
      stroke="var(--art-meadow-leaf-deep)"
      stroke-width="7"
      stroke-linecap="round"
    />
    <ellipse
      cx="1468"
      cy="690"
      rx="22"
      ry="42"
      transform="rotate(36 1468 690)"
      fill="var(--art-meadow-leaf)"
    />
    <ellipse
      cx="1416"
      cy="690"
      rx="20"
      ry="38"
      transform="rotate(18 1416 690)"
      fill="var(--art-meadow-clover)"
    />
    <ellipse
      cx="1350"
      cy="700"
      rx="18"
      ry="34"
      transform="rotate(-22 1350 700)"
      fill="var(--art-meadow-leaf)"
    />
  </g>
</svg>

<style>
  .library-nook {
    display: block;
    height: 100%;
    width: 100%;
  }
</style>
