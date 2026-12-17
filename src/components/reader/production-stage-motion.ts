import { subscribeDocumentVisibility } from '../../lib/motion/index.ts';
import {
  createProductionRigMotion,
  deriveProductionRigPlacements,
  deriveProductionRigResponse,
  type ProductionRigMotion,
  type ProductionStageScene,
} from '../../lib/reader/index.ts';

export interface ProductionStageMotionParams {
  readonly scene: ProductionStageScene | null;
  readonly calm?: boolean;
}

/**
 * Svelte action that runs the production rig choreography for a non-story-page
 * stage (library, cover, end). One gesture runs at a time, hidden tabs suspend
 * motion, calm holds static poses, and the rig is disposed on route change.
 */
export function productionStageMotion(
  node: Element,
  params: ProductionStageMotionParams = { scene: null },
) {
  let rig: ProductionRigMotion | null = null;
  let activeSceneKey: string | null = null;

  const unsubscribe = subscribeDocumentVisibility((hidden) => {
    if (hidden) {
      rig?.suspend();
    } else {
      rig?.resume();
    }
  });

  function sync(next: ProductionStageMotionParams): void {
    const scene = next.scene;
    if (scene === null) {
      rig?.dispose();
      rig = null;
      activeSceneKey = null;
      return;
    }
    if (rig === null || activeSceneKey !== scene.sceneKey) {
      rig?.dispose();
      const response = scene.hotspot === null ? null : deriveProductionRigResponse(scene);
      rig = createProductionRigMotion({
        calm: next.calm === true,
        placements: deriveProductionRigPlacements(scene),
        responses: response === null ? undefined : { [scene.pageId]: response },
        root: () => node,
      });
      activeSceneKey = scene.sceneKey;
      rig.start();
      return;
    }
    rig.setCalm(next.calm === true);
  }

  sync(params);

  return {
    update(next: ProductionStageMotionParams) {
      sync(next);
    },
    destroy() {
      unsubscribe();
      rig?.dispose();
      rig = null;
      activeSceneKey = null;
    },
  };
}
