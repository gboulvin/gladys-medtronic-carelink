import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { refreshPump, resetPumpState } from '../src/devices/pump.js';
import { CARELINK_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { CONFIG, SAMPLE, json } from './fixtures.js';

const gladys = createFakeGladys();
const widget = WIDGETS[CARELINK_STATUS_WIDGET];
const getContent = () =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config: CONFIG });

test('the content is valid before any reading', async () => {
  resetPumpState();
  assert.deepEqual(validateWidgetContent(await getContent()), []);
});

test('the content is valid after a reading, and shows the supplies', async () => {
  resetPumpState();
  await refreshPump(gladys, CONFIG, {
    fetchImpl: async () => json(200, SAMPLE),
    tokenFile: '/nonexistent/t.json',
  });
  const content = await getContent();
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.ok(status.items.length >= 3);
});

test('the live tiles reference features the integration publishes', async () => {
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, CONFIG).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = (await getContent()).components.filter((c) => c.device_feature);
  assert.ok(tiles.length >= 3);
  for (const tile of tiles) {
    assert.ok(featureIds.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('the refresh button reads CareLink and answers a short toast', async () => {
  resetPumpState();
  const fresh = createFakeGladys();
  // The widget action reads through the global fetch: stub it, no network.
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => json(200, SAMPLE);
  try {
    const message = await widget.action(fresh, {
      actionKey: 'refresh',
      params: {},
      config: CONFIG,
    });
    assert.ok(message.en && message.en.length <= 200);
    assert.ok(fresh.fake.states.length > 0);
  } finally {
    globalThis.fetch = realFetch;
  }
  await assert.rejects(widget.action(fresh, { actionKey: 'nope', params: {}, config: CONFIG }));
});

test('refreshWidgets nudges every declared widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
