import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CarelinkError, convertGlucose, createClient, parseReading } from '../src/carelink.js';
import { normalizeConfig } from '../src/config.js';
import { CONFIG, SAMPLE, json } from './fixtures.js';

test('parseReading flattens the CareLink message', () => {
  const reading = parseReading(SAMPLE);
  assert.equal(reading.glucose, 112);
  assert.equal(reading.trend, -1);
  assert.equal(reading.activeInsulin, 1.25);
  assert.equal(reading.reservoir, 145);
  assert.equal(reading.pumpInRange, 1);
});

test('parseReading maps a missing or zero glucose to null, never to 0', () => {
  assert.equal(parseReading({ lastSG: { sg: 0 } }).glucose, null);
  const empty = parseReading({});
  assert.equal(empty.glucose, null);
  assert.equal(empty.reservoir, null);
  assert.equal(empty.trend, 0);
});

test('convertGlucose follows the chosen unit', () => {
  assert.equal(convertGlucose(180, 'mgdl'), 180);
  assert.equal(convertGlucose(180, 'mmol'), 10);
  assert.equal(convertGlucose(null, 'mmol'), null);
});

test('the client sends the bearer token and the account', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return json(200, SAMPLE);
  };
  const reading = await createClient(CONFIG, {
    fetchImpl,
    tokenFile: '/nonexistent/t.json',
  }).fetchReading();
  assert.equal(reading.glucose, 112);
  assert.match(calls[0].url, /^https:\/\/clcloud\.minimed\.eu\//);
  assert.equal(calls[0].init.headers.authorization, 'Bearer a1');
  assert.equal(JSON.parse(calls[0].init.body).username, 'Jane');
});

test('a refused token is renewed once, then persisted under the token file', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'carelink-'));
  const tokenFile = path.join(dir, 'tokens.json');
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push(url);
    if (url.includes('/token')) {
      assert.match(String(init.body), /grant_type=refresh_token/);
      return json(200, { access_token: 'a2', refresh_token: 'r2' });
    }
    return init.headers.authorization === 'Bearer a2' ? json(200, SAMPLE) : json(401, {});
  };
  const reading = await createClient(CONFIG, { fetchImpl, tokenFile }).fetchReading();
  assert.equal(reading.glucose, 112);
  assert.equal(seen.length, 3, 'data, token, data');
  assert.equal(JSON.parse(await readFile(tokenFile, 'utf8')).refresh_token, 'r2');

  // A new client reuses the renewed pair instead of the stale pasted one.
  const next = [];
  await createClient(CONFIG, {
    fetchImpl: async (url, init) => {
      next.push(init.headers.authorization);
      return json(200, SAMPLE);
    },
    tokenFile,
  }).fetchReading();
  assert.deepEqual(next, ['Bearer a2']);
});

test('errors never contain a token', async () => {
  const fetchImpl = async () => json(500, {});
  await assert.rejects(
    createClient(CONFIG, { fetchImpl, tokenFile: '/nonexistent/t.json' }).fetchReading(),
    (err) => err instanceof CarelinkError && !/a1|r1|secret|mag/.test(err.message),
  );
});

test('incomplete credentials are refused before any request', async () => {
  const fetchImpl = async () => assert.fail('no request expected');
  await assert.rejects(
    createClient(normalizeConfig(), { fetchImpl }).fetchReading(),
    CarelinkError,
  );
});
