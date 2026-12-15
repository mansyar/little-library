<script lang="ts">
  import { START_SCREEN_COPY } from './lib/content';
</script>

<main class="start-screen">
  <div class="start-screen__halo" aria-hidden="true"></div>
  <div class="start-screen__content">
    <div class="start-screen__emblem" aria-hidden="true">
      <span class="start-screen__page start-screen__page--back"></span>
      <span class="start-screen__page start-screen__page--front"></span>
      <span class="start-screen__spine"></span>
    </div>
    <h1 class="start-screen__title">{START_SCREEN_COPY.heading}</h1>
    <p class="start-screen__tagline">{START_SCREEN_COPY.tagline}</p>
  </div>
</main>

<style>
  .start-screen {
    align-items: center;
    display: grid;
    justify-items: center;
    min-height: 100dvh;
    padding: var(--space-xl) var(--layout-gutter);
    position: relative;
  }

  .start-screen__halo {
    background: radial-gradient(circle at center, var(--color-accent-soft), transparent 68%);
    border-radius: var(--radius-pill);
    height: var(--layout-accent-size);
    left: 50%;
    opacity: 0.55;
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
    width: var(--layout-accent-size);
  }

  .start-screen__content {
    align-items: center;
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
    max-width: var(--layout-content-width);
    position: relative;
    text-align: center;
    width: 100%;
    z-index: 1;
  }

  .start-screen__emblem {
    animation: calm-float var(--motion-duration-slow) var(--motion-ease-calm) infinite alternate;
    aspect-ratio: 4 / 3;
    margin-bottom: var(--space-md);
    position: relative;
    width: var(--layout-emblem-width);
  }

  .start-screen__page {
    border-radius: var(--radius-md);
    position: absolute;
  }

  .start-screen__page--back {
    background: var(--color-sky);
    box-shadow: var(--shadow-soft);
    height: 78%;
    left: 12%;
    top: 4%;
    transform: rotate(5deg);
    width: 70%;
  }

  .start-screen__page--front {
    background: var(--color-surface);
    border: 0.18rem solid var(--color-accent);
    box-shadow: var(--shadow-soft);
    bottom: 4%;
    height: 78%;
    right: 12%;
    width: 70%;
  }

  .start-screen__spine {
    background: var(--color-accent);
    border-radius: var(--radius-sm);
    bottom: 10%;
    height: 70%;
    left: 50%;
    opacity: 0.8;
    position: absolute;
    transform: translateX(-50%) rotate(2deg);
    width: 0.35rem;
    z-index: 1;
  }

  .start-screen__title {
    color: var(--color-ink);
    font-family: var(--type-display-family);
    font-size: var(--type-size-display);
    font-weight: var(--type-weight-display);
    letter-spacing: var(--type-letter-spacing-display);
    line-height: var(--type-line-height-tight);
    margin: 0;
    text-wrap: balance;
  }

  .start-screen__tagline {
    color: var(--color-ink-soft);
    font-family: var(--type-body-family);
    font-size: var(--type-size-tagline);
    font-weight: var(--type-weight-body);
    line-height: var(--type-line-height-base);
    margin: 0;
    max-width: var(--layout-tagline-width);
    text-wrap: balance;
  }

  @keyframes calm-float {
    from {
      transform: translateY(calc(var(--motion-float-offset) * -1)) rotate(-1.5deg);
    }

    to {
      transform: translateY(var(--motion-float-offset)) rotate(1.5deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .start-screen__emblem {
      animation: none;
    }
  }

  @media (max-width: 480px) {
    .start-screen {
      padding-block: var(--space-xl);
    }

    .start-screen__content {
      gap: var(--space-xs);
    }

    .start-screen__emblem {
      margin-bottom: var(--space-sm);
    }
  }
</style>
