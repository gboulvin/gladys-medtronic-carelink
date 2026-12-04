import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  createPoller,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import {
  GLUCOSE_TRIGGER,
  SUPPLIES_TRIGGER,
  glucoseZone,
  pump,
  refreshPump,
  resetPumpState,
} from '../src/devices/pump.js';
import { normalizeConfig } from '../src/config.js';
import { CONFIG, SAMPLE, json } from './fixtures.js';

const gladys = createFakeGladys();

// A fetch that answers CareLink with the given patientData overrides.
const serving =
  (overrides = {}) =>
  async () =>
    json(200, { patientData: { ...SAMPLE.patientData, ...overrides } });
const deps = (overrides) => ({ fetchImpl: serving(overrides), tokenFile: '/nonexistent/t.json' });

test('every blueprint exposes the required shape', () => {
  for (const bp of DEVICE_BLUEPRINTS) {
    assert.equal(typeof bp.key, 'string');
    assert.equal(typeof bp.deviceExternalId, 'function');
    assert.equal(typeof bp.buildDevice, 'function');
  }
});

test('Gladys accepts the discovery payload, in both glucose units', async () => {
  for (const glucose_unit of ['mgdl', 'mmol']) {
    const fresh = createFakeGladys();
    const config = normalizeConfig({ ...CONFIG, glucose_unit });
    await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, config));
    assert.equal(fresh.fake.discoveredDevices.length, DEVICE_BLUEPRINTS.length);
  }
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(gladys, CONFIG)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), `${where}: range`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('the device is polled once a minute at most', () => {
  const device = pump.buildDevice(gladys, CONFIG);
  assert.equal(device.should_poll, true);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
});

test('the external id depends on the account, not on a label', () => {
  const a = pump.deviceExternalId(gladys, normalizeConfig({ username: 'Jane' }));
  const b = pump.deviceExternalId(gladys, normalizeConfig({ username: 'jane' }));
  assert.equal(a, b);
  assert.notEqual(a, pump.deviceExternalId(gladys, normalizeConfig({ username: 'john' })));
});

test('the poller reads at the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  resetPumpState();
  const fresh = createFakeGladys();
  const pollDevice = createPoller();
  const device = { external_id: pump.deviceExternalId(fresh, CONFIG) };
  const config = normalizeConfig({ ...CONFIG, poll_frequency: 300 });
  assert.equal(findBlueprintByDevice(fresh, device, config), pump);

  assert.equal(await pollDevice(fresh, device, config, deps()), true);
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
    assert.equal(await pollDevice(fresh, device, config, deps()), minute === 5);
  }
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(await pollDevice(fresh, device, config, deps()), true, 'due at five minutes');
});

test('a poll publishes every value CareLink gave, in the chosen unit', async () => {
  resetPumpState();
  const fresh = createFakeGladys();
  await pump.onPoll(fresh, normalizeConfig({ ...CONFIG, glucose_unit: 'mmol' }), deps());
  const byFeature = Object.fromEntries(
    fresh.fake.states.map((s) => [s.device_feature_external_id.split(':').pop(), s.state]),
  );
  assert.equal(byFeature.glucose, 6.2);
  assert.equal(byFeature.reservoir, 145);
  assert.equal(byFeature['pump-battery'], 80);
  assert.equal(byFeature.trend, -1);
});

test('a missing value is not published', async () => {
  resetPumpState();
  const fresh = createFakeGladys();
  await refreshPump(fresh, CONFIG, deps({ reservoirRemainingUnits: undefined }));
  assert.ok(!fresh.fake.states.some((s) => s.device_feature_external_id.endsWith('reservoir')));
});

test('a poll without credentials reads nothing', async () => {
  const fresh = createFakeGladys();
  await pump.onPoll(fresh, normalizeConfig(), {
    fetchImpl: () => assert.fail('no request expected'),
  });
  assert.equal(fresh.fake.states.length, 0);
});

test('glucoseZone uses the thresholds of the config', () => {
  assert.equal(glucoseZone(60, CONFIG), 'low');
  assert.equal(glucoseZone(100, CONFIG), 'in_range');
  assert.equal(glucoseZone(250, CONFIG), 'high');
  assert.equal(glucoseZone(null, CONFIG), null);
});

test('the glucose trigger fires on the crossing only, never on the first read or while it lasts', async () => {
  resetPumpState();
  const fresh = createFakeGladys();
  const events = () => fresh.fake.sceneEvents.filter((e) => e.key === GLUCOSE_TRIGGER);
  const read = (sg) => refreshPump(fresh, CONFIG, deps({ lastSG: { sg } }));

  await read(55); // first read, already low: no event (restart safe)
  assert.equal(events().length, 0);
  await read(110);
  await read(250); // in range -> high
  assert.equal(events().length, 1);
  assert.equal(events()[0].data.level, 'high');
  assert.equal(events()[0].data.glucose, 250);
  await read(260); // still high
  assert.equal(events().length, 1);
  await read(100); // back in range: no event
  await read(50); // -> low
  assert.equal(events().length, 2);
  assert.equal(events()[1].data.level, 'low');
});

test('the supplies trigger fires when a supply runs low, once', async () => {
  resetPumpState();
  const fresh = createFakeGladys();
  const events = () => fresh.fake.sceneEvents.filter((e) => e.key === SUPPLIES_TRIGGER);
  await refreshPump(fresh, CONFIG, deps({ reservoirRemainingUnits: 100 }));
  await refreshPump(fresh, CONFIG, deps({ reservoirRemainingUnits: 15 }));
  await refreshPump(fresh, CONFIG, deps({ reservoirRemainingUnits: 10 }));
  assert.equal(events().length, 1);
  assert.equal(events()[0].data.supply, 'reservoir');
  assert.equal(events()[0].data.value, 15);
});

test('the test_connection action explains what is missing, or reports the glucose', async () => {
  resetPumpState();
  const fresh = createFakeGladys();
  const missing = await pump.actions.test_connection(fresh, { config: normalizeConfig() });
  assert.ok(missing.en && missing.fr && missing.de && missing.es);
  const ok = await pump.actions.test_connection(fresh, { config: CONFIG, deps: deps() });
  assert.match(ok.en, /112/);
});
