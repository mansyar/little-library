import { createStageParallax } from './motion-runtime.ts';

export interface StageParallaxActionParams {
  readonly calm?: boolean;
}

/**
 * Svelte action that attaches layered pointer parallax and ambient drift to a
 * `.reader-stage` element. Actions only run on the client; the controller is
 * disposed automatically when the view unmounts on route change.
 */
export function stageParallax(node: Element, params: StageParallaxActionParams = {}) {
  const controller = createStageParallax(node, { calm: params.calm === true });
  return {
    update(next: StageParallaxActionParams) {
      controller.setCalm(next.calm === true);
    },
    destroy() {
      controller.dispose();
    },
  };
}
