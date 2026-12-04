// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// `gladys-assistant-integration.json`. This module provides the defaults and
// normalizes the received object so the rest of the code never meets
// `undefined` nor a number sent as a string.
// -----------------------------------------------------------------------------

// MUST stay consistent with the `default` values of the manifest (checked by
// test/manifest.test.js).
export const DEFAULT_CONFIG = {
  region: 'eu', // 'eu' | 'us'
  role: 'patient', // 'patient' | 'carepartner'
  glucose_unit: 'mgdl', // 'mgdl' | 'mmol'
  // Glucose thresholds are always in mg/dL, whatever the display unit.
  low_threshold: 70,
  high_threshold: 180,
  reservoir_low: 20, // units left
  battery_low: 20, // percent left
  // Seconds between two reads. Gladys polls at most once a minute: slower
  // intervals are applied by skipping polls (see createPoller).
  poll_frequency: 300,
};

const text = (value) => (typeof value === 'string' ? value.trim() : '');
const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const number = (value, fallback) => {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    username: text(raw.username),
    region: oneOf(raw.region, ['eu', 'us'], DEFAULT_CONFIG.region),
    role: oneOf(raw.role, ['patient', 'carepartner'], DEFAULT_CONFIG.role),
    patient_id: text(raw.patient_id),
    access_token: text(raw.access_token),
    refresh_token: text(raw.refresh_token),
    client_id: text(raw.client_id),
    client_secret: text(raw.client_secret),
    mag_identifier: text(raw.mag_identifier),
    glucose_unit: oneOf(raw.glucose_unit, ['mgdl', 'mmol'], DEFAULT_CONFIG.glucose_unit),
    low_threshold: number(raw.low_threshold, DEFAULT_CONFIG.low_threshold),
    high_threshold: number(raw.high_threshold, DEFAULT_CONFIG.high_threshold),
    reservoir_low: number(raw.reservoir_low, DEFAULT_CONFIG.reservoir_low),
    battery_low: number(raw.battery_low, DEFAULT_CONFIG.battery_low),
    poll_frequency: number(raw.poll_frequency, DEFAULT_CONFIG.poll_frequency),
  };
}
