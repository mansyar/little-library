import { createPaintedStageMotion } from '../../lib/reader/painted-motion.ts';

export interface PaintedStageMotionActionParams {
  readonly calm?: boolean;
}

/**
 * Svelte action attaching painted-stage overscan drift and pointer parallax.
 * The controller disposes listeners/animations when the stage unmounts or the
 * route/page changes, and updates calm mode live without remounting the image.
 */
export function paintedStageMotion(node: Element, params: PaintedStageMotionActionParams = {}) {
  const controller = createPaintedStageMotion(node, { calm: params.calm === true });
  return {
    update(next: PaintedStageMotionActionParams) {
      controller.setCalm(next.calm === true);
    },
    destroy() {
      controller.dispose();
    },
  };
}
