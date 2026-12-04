// -----------------------------------------------------------------------------
// Device type: INSULIN PUMP + SENSOR (one Medtronic CareLink account).
//
// Read-only sensors refreshed by polling the CareLink cloud. The same read also
// fires the scene triggers: `glucose_out_of_range` when the glucose enters the
// low or high zone, `supplies_low` when the reservoir or a battery runs low.
// Events are sent on the CROSSING only, never on every poll (300 events/min
// budget, and a scene must not start every five minutes for one same low).
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { convertGlucose, createClient, hasCredentials } from '../carelink.js';

const DEVICE_TYPE = 'pump';

const logger = createLogger({ name: DEVICE_TYPE });

// Feature keys, kept in one place so discovery and polling always agree.
export const FEATURE = {
  GLUCOSE: 'glucose',
  TREND: 'trend',
  ACTIVE_INSULIN: 'active-insulin',
  RESERVOIR: 'reservoir',
  PUMP_BATTERY: 'pump-battery',
  SENSOR_BATTERY: 'sensor-battery',
  SENSOR_HOURS: 'sensor-hours',
  IN_RANGE: 'pump-in-range',
};

// Scene trigger keys, as declared in the manifest `scene_triggers`.
export const GLUCOSE_TRIGGER = 'glucose_out_of_range';
export const SUPPLIES_TRIGGER = 'supplies_low';

// Last reading, shared with the widget and the scene action.
let lastReading = null;
// What the previous poll saw, to fire an event on a crossing only.
let lastZone = null;
const lastLow = { reservoir: null, pump_battery: null, sensor_battery: null };

export const getLastReading = () => lastReading;

/** Forget everything seen so far (tests, and a change of account). */
export function resetPumpState() {
  lastReading = null;
  lastZone = null;
  for (const key of Object.keys(lastLow)) {
    lastLow[key] = null;
  }
}

// The platform id is the CareLink account: stable, unlike any label.
const platformId = (config) => config.username.toLowerCase() || 'account';

export function glucoseZone(mgdl, config) {
  if (mgdl === null) {
    return null;
  }
  if (mgdl < config.low_threshold) {
    return 'low';
  }
  return mgdl > config.high_threshold ? 'high' : 'in_range';
}

async function fireEvents(gladys, reading, config, ids) {
  const zone = glucoseZone(reading.glucose, config);
  if (zone !== null) {
    if (lastZone !== null && zone !== lastZone && zone !== 'in_range') {
      await gladys.publishSceneEvent(GLUCOSE_TRIGGER, {
        device: ids.device,
        level: zone,
        glucose: convertGlucose(reading.glucose, config.glucose_unit),
        trend: reading.trendName,
      });
    }
    lastZone = zone;
  }
  const supplies = {
    reservoir: [reading.reservoir, config.reservoir_low],
    pump_battery: [reading.pumpBattery, config.battery_low],
    sensor_battery: [reading.sensorBattery, config.battery_low],
  };
  for (const [supply, [value, limit]] of Object.entries(supplies)) {
    if (value === null) {
      continue;
    }
    const isLow = value <= limit;
    if (isLow && lastLow[supply] === false) {
      await gladys.publishSceneEvent(SUPPLIES_TRIGGER, { device: ids.device, supply, value });
    }
    lastLow[supply] = isLow;
  }
}

/**
 * Read CareLink, publish the states and fire the scene events.
 * Resolves the reading. `deps` carries `fetchImpl` and `tokenFile` (tests).
 */
export async function refreshPump(gladys, config, deps) {
  const ids = gladys.externalIds(DEVICE_TYPE, platformId(config));
  const reading = await createClient(config, deps).fetchReading();
  lastReading = reading;

  const candidates = [
    [FEATURE.GLUCOSE, convertGlucose(reading.glucose, config.glucose_unit)],
    [FEATURE.TREND, reading.glucose === null ? null : reading.trend],
    [FEATURE.ACTIVE_INSULIN, reading.activeInsulin],
    [FEATURE.RESERVOIR, reading.reservoir],
    [FEATURE.PUMP_BATTERY, reading.pumpBattery],
    [FEATURE.SENSOR_BATTERY, reading.sensorBattery],
    [FEATURE.SENSOR_HOURS, reading.sensorHours],
    [FEATURE.IN_RANGE, reading.pumpInRange],
  ];
  // A value CareLink does not give is skipped: publishing a made-up one would
  // draw a false point in the history.
  const states = candidates
    .filter(([, state]) => state !== null)
    .map(([key, state]) => ({ device_feature_external_id: ids.feature(key), state }));
  if (states.length > 0) {
    await gladys.publishStates(states);
  }
  await fireEvents(gladys, reading, config, ids);
  return reading;
}

export const pump = {
  key: DEVICE_TYPE,

  // Scene triggers this device fires (checked against the manifest by the tests).
  sceneTriggers: [GLUCOSE_TRIGGER, SUPPLIES_TRIGGER],

  deviceExternalId(gladys, config) {
    return gladys.externalIds(DEVICE_TYPE, platformId(config)).device;
  },

  buildDevice(gladys, config) {
    const ids = gladys.externalIds(DEVICE_TYPE, platformId(config));
    const mmol = config.glucose_unit === 'mmol';
    const sensor = (key, name, category, type, extra) => ({
      name,
      external_id: ids.feature(key),
      category,
      type,
      read_only: true,
      has_feedback: false,
      keep_history: true,
      ...extra,
    });
    const { SENSOR, BATTERY, DURATION, VOLUME_SENSOR } = DEVICE_FEATURE_TYPES;
    const C = DEVICE_FEATURE_CATEGORIES;
    return {
      name: 'Medtronic pump and sensor',
      external_id: ids.device,
      // Polled once a minute at most: the user's own interval is applied by
      // the poller (createPoller in ./index.js).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        // Gladys has no glucose category: the unit is in the name.
        sensor(
          FEATURE.GLUCOSE,
          mmol ? 'Glucose (mmol/L)' : 'Glucose (mg/dL)',
          C.UNKNOWN,
          SENSOR.DECIMAL,
          mmol ? { min: 1, max: 33 } : { min: 20, max: 600 },
        ),
        sensor(FEATURE.TREND, 'Glucose trend', C.UNKNOWN, SENSOR.INTEGER, { min: -3, max: 3 }),
        sensor(FEATURE.ACTIVE_INSULIN, 'Active insulin (U)', C.UNKNOWN, SENSOR.DECIMAL, {
          min: 0,
          max: 100,
        }),
        sensor(FEATURE.RESERVOIR, 'Reservoir (U)', C.VOLUME_SENSOR, VOLUME_SENSOR.DECIMAL, {
          min: 0,
          max: 400,
        }),
        sensor(FEATURE.PUMP_BATTERY, 'Pump battery', C.BATTERY, BATTERY.INTEGER, {
          unit: DEVICE_FEATURE_UNITS.PERCENT,
          min: 0,
          max: 100,
        }),
        sensor(FEATURE.SENSOR_BATTERY, 'Sensor battery', C.BATTERY, BATTERY.INTEGER, {
          unit: DEVICE_FEATURE_UNITS.PERCENT,
          min: 0,
          max: 100,
        }),
        sensor(FEATURE.SENSOR_HOURS, 'Sensor life left', C.DURATION, DURATION.INTEGER, {
          unit: DEVICE_FEATURE_UNITS.HOURS,
          min: 0,
          max: 240,
        }),
        sensor(FEATURE.IN_RANGE, 'Pump in range', C.UNKNOWN, SENSOR.BINARY, { min: 0, max: 1 }),
      ],
    };
  },

  // Manifest actions owned by this device type (button in the Configuration
  // screen, the resolved message is shown under it).
  actions: {
    async test_connection(gladys, { config, deps }) {
      if (!hasCredentials(config)) {
        return {
          en: 'Fill in the account and the four token fields first.',
          fr: "Renseignez d'abord le compte et les quatre champs de jetons.",
          de: 'Füllen Sie zuerst das Konto und die vier Token-Felder aus.',
          es: 'Rellene primero la cuenta y los cuatro campos de token.',
        };
      }
      const reading = await refreshPump(gladys, config, deps);
      const value = convertGlucose(reading.glucose, config.glucose_unit) ?? '–';
      return {
        en: `CareLink OK: glucose ${value}.`,
        fr: `CareLink OK : glycémie ${value}.`,
        de: `CareLink OK: Glukose ${value}.`,
        es: `CareLink OK: glucosa ${value}.`,
      };
    },
  },

  async onPoll(gladys, config, deps) {
    if (!hasCredentials(config)) {
      logger.warn('Poll skipped: the CareLink credentials are not filled in');
      return;
    }
    await refreshPump(gladys, config, deps);
  },
};
