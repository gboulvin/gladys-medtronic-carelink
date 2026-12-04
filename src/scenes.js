// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), handled here by `key`; index.js
// registers each with `gladys.onSceneAction(key, ...)`.
//
// The scene TRIGGERS are the other direction: they are fired by the device
// when it reads CareLink, see src/devices/pump.js. Never fire one as a
// consequence of an action received here: a scene bound to it would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { convertGlucose } from './carelink.js';
import { refreshPump } from './devices/pump.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Read CareLink now instead of waiting for the next poll, and hand the
  // reading to the following actions of the scene. Throwing fails this action
  // only (the scene continues).
  async refresh_data(gladys, { config, deps }) {
    logger.info('Scene action refresh_data');
    const reading = await refreshPump(gladys, config, deps);
    return {
      glucose: convertGlucose(reading.glucose, config.glucose_unit) ?? 0,
      trend: reading.trendName,
      reservoir: reading.reservoir ?? 0,
    };
  },
};
