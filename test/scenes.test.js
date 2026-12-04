import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { DEVICE_BLUEPRINTS } from '../src/devices/index.js';
import { resetPumpState } from '../src/devices/pump.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { CONFIG, SAMPLE, json } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declared = (list, key) => manifest[list].find((entry) => entry.key === key);
const fieldKeys = (entry) => (entry.fields ?? []).map((f) => f.key);

const deps = {
  fetchImpl: async () => json(200, SAMPLE),
  tokenFile: '/nonexistent/t.json',
};

test('refresh_data reads CareLink and returns exactly the declared outputs', async () => {
  resetPumpState();
  const gladys = createFakeGladys();
  const result = await SCENE_ACTIONS.refresh_data(gladys, { fields: {}, config: CONFIG, deps });
  assert.deepEqual(result, { glucose: 112, trend: 'DOWN', reservoir: 145 });
  const outputs = declared('scene_actions', 'refresh_data').outputs.map((o) => o.key);
  assert.deepEqual(Object.keys(result).sort(), outputs.sort());
  assert.ok(gladys.fake.states.length > 0, 'the states are published too');
});

test('refresh_data fails the action when CareLink refuses', async () => {
  const gladys = createFakeGladys();
  await assert.rejects(
    SCENE_ACTIONS.refresh_data(gladys, {
      fields: {},
      config: CONFIG,
      deps: { fetchImpl: async () => json(500, {}), tokenFile: '/nonexistent/t.json' },
    }),
  );
});

test('the events carry only keys the triggers declare', async () => {
  resetPumpState();
  const gladys = createFakeGladys();
  const { refreshPump } = await import('../src/devices/pump.js');
  const serve = (patientData) => ({
    fetchImpl: async () => json(200, { patientData: { ...SAMPLE.patientData, ...patientData } }),
    tokenFile: '/nonexistent/t.json',
  });
  await refreshPump(gladys, CONFIG, serve({}));
  await refreshPump(gladys, CONFIG, serve({ lastSG: { sg: 40 }, reservoirRemainingUnits: 5 }));
  assert.equal(gladys.fake.sceneEvents.length, 2);
  for (const event of gladys.fake.sceneEvents) {
    const trigger = declared('scene_triggers', event.key);
    const allowed = new Set([...fieldKeys(trigger), ...trigger.variables.map((v) => v.key)]);
    for (const key of Object.keys(event.data)) {
      assert.ok(allowed.has(key), `${event.key}: "${key}" is neither a field nor a variable`);
    }
    assert.equal(event.data.device, DEVICE_BLUEPRINTS[0].deviceExternalId(gladys, CONFIG));
  }
});

test('every scene text is available in four languages', () => {
  const entries = [...manifest.scene_triggers, ...manifest.scene_actions, ...manifest.widgets];
  for (const entry of entries) {
    for (const lang of ['en', 'fr', 'de', 'es']) {
      assert.ok(entry.label[lang], `${entry.key}: label.${lang}`);
      assert.ok(entry.description[lang], `${entry.key}: description.${lang}`);
    }
  }
});
