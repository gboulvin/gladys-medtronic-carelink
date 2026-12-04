import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults for an empty configuration', () => {
  const config = normalizeConfig();
  for (const [key, value] of Object.entries(DEFAULT_CONFIG)) {
    assert.equal(config[key], value, key);
  }
  assert.equal(config.username, '');
});

test('normalizeConfig keeps user values and trims the text', () => {
  const config = normalizeConfig({ username: '  jane  ', region: 'us', glucose_unit: 'mmol' });
  assert.equal(config.username, 'jane');
  assert.equal(config.region, 'us');
  assert.equal(config.glucose_unit, 'mmol');
});

test('normalizeConfig coerces numeric strings and ignores unknown choices', () => {
  const config = normalizeConfig({ poll_frequency: '600', low_threshold: 'abc', region: 'moon' });
  assert.equal(config.poll_frequency, 600);
  assert.equal(config.low_threshold, DEFAULT_CONFIG.low_threshold);
  assert.equal(config.region, 'eu');
});
