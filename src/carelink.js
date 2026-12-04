// -----------------------------------------------------------------------------
// Medtronic CareLink cloud client.
//
// CareLink has no public API: this follows the unofficial one the CareLink
// Connect app and the Home Assistant integration use. The user pastes the OAuth
// values captured by the CareLink login (the content of `logindata.json` of the
// carelink-python-client tool); the access token is short-lived, so the client
// renews it with the refresh token and keeps the renewed pair under /data (the
// only writable volume of the container).
//
// Nothing here logs a token, and the network is reachable through the
// injectable `fetchImpl` so the tests never touch it.
// -----------------------------------------------------------------------------

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const DEFAULT_TOKEN_FILE = '/data/carelink-tokens.json';

// Servers by region: the data cloud and the token service.
export const SERVERS = {
  eu: { data: 'https://clcloud.minimed.eu', auth: 'https://carelink.minimed.eu' },
  us: { data: 'https://clcloud.minimed.com', auth: 'https://carelink.minimed.com' },
};

const DATA_PATH = '/connect/carepartner/v13/display/message';
const TOKEN_PATH = '/patient/connect/token';
const REQUEST_TIMEOUT_MS = 20_000;

// Glucose trend arrows, as CareLink names them, to a signed step (-3..3).
const TREND_STEPS = {
  UP_TRIPLE: 3,
  UP_DOUBLE: 2,
  UP: 1,
  NONE: 0,
  DOWN: -1,
  DOWN_DOUBLE: -2,
  DOWN_TRIPLE: -3,
};

export const MGDL_PER_MMOL = 18.018;

export class CarelinkError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'CarelinkError';
    this.status = status;
  }
}

const finite = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/**
 * Turn a CareLink "display message" into the flat reading the integration uses.
 * Every field is optional on the cloud side (a pump without sensor, a sensor
 * warming up): a missing one is `null`, never a made-up zero.
 */
export function parseReading(raw) {
  const data = raw?.patientData ?? raw ?? {};
  const sg = finite(data.lastSG?.sg);
  const trendName = typeof data.lastSGTrend === 'string' ? data.lastSGTrend : 'NONE';
  const inRange = data.conduitMedicalDeviceInRange;
  return {
    // CareLink reports 0 while the sensor has no value.
    glucose: sg !== null && sg > 0 ? sg : null,
    glucoseTime: data.lastSG?.datetime ?? null,
    trend: TREND_STEPS[trendName] ?? 0,
    trendName,
    activeInsulin: finite(data.activeInsulin?.amount),
    reservoir: finite(data.reservoirRemainingUnits),
    pumpBattery: finite(data.medicalDeviceBatteryLevelPercent),
    sensorBattery: finite(data.gstBatteryLevel),
    sensorHours: finite(data.sensorDurationHours),
    pumpInRange: typeof inRange === 'boolean' ? Number(inRange) : null,
  };
}

/** mg/dL to the unit the user chose, with the precision that unit reads at. */
export function convertGlucose(mgdl, unit) {
  if (mgdl === null) {
    return null;
  }
  return unit === 'mmol' ? Math.round((mgdl / MGDL_PER_MMOL) * 10) / 10 : Math.round(mgdl);
}

export function hasCredentials(config) {
  return Boolean(
    config.username &&
    config.refresh_token &&
    config.client_id &&
    config.client_secret &&
    config.mag_identifier,
  );
}

async function readTokens(tokenFile, config) {
  try {
    const stored = JSON.parse(await readFile(tokenFile, 'utf8'));
    // The pair the user pasted wins as soon as it changes.
    if (stored.origin === config.refresh_token) {
      return stored;
    }
  } catch {
    // No file yet, or unreadable: start from the configuration.
  }
  return {
    origin: config.refresh_token,
    access_token: config.access_token,
    refresh_token: config.refresh_token,
  };
}

/**
 * Create a client bound to one configuration.
 * @param {object} config normalized configuration
 * @param {{ fetchImpl?: typeof fetch, tokenFile?: string }} [deps]
 */
export function createClient(config, { fetchImpl = fetch, tokenFile = DEFAULT_TOKEN_FILE } = {}) {
  const servers = SERVERS[config.region] ?? SERVERS.eu;
  let tokens;

  async function request(url, init) {
    try {
      return await fetchImpl(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch (err) {
      throw new CarelinkError(`CareLink unreachable: ${err.message}`);
    }
  }

  async function refresh() {
    const response = await request(`${servers.auth}${TOKEN_PATH}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'mag-identifier': config.mag_identifier,
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: tokens.refresh_token,
        client_id: config.client_id,
        client_secret: config.client_secret,
      }),
    });
    if (!response.ok) {
      throw new CarelinkError(
        `Token renewal refused (HTTP ${response.status}): log in to CareLink again and paste new tokens`,
        response.status,
      );
    }
    const body = await response.json();
    if (!body.access_token) {
      throw new CarelinkError('Token renewal returned no access token');
    }
    tokens = {
      origin: config.refresh_token,
      access_token: body.access_token,
      refresh_token: body.refresh_token ?? tokens.refresh_token,
    };
    try {
      await mkdir(path.dirname(tokenFile), { recursive: true });
      await writeFile(tokenFile, JSON.stringify(tokens), { mode: 0o600 });
    } catch {
      // Not persisted: the pair is renewed again after a restart.
    }
  }

  async function fetchData() {
    const body = { username: config.username, role: config.role };
    if (config.role === 'carepartner' && config.patient_id) {
      body.patientId = config.patient_id;
    }
    return request(`${servers.data}${DATA_PATH}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${tokens.access_token}`,
      },
      body: JSON.stringify(body),
    });
  }

  return {
    /** Fetch and parse the latest reading, renewing the token once if refused. */
    async fetchReading() {
      if (!hasCredentials(config)) {
        throw new CarelinkError('CareLink credentials are incomplete');
      }
      tokens ??= await readTokens(tokenFile, config);
      if (!tokens.access_token) {
        await refresh();
      }
      let response = await fetchData();
      if (response.status === 401 || response.status === 403) {
        await refresh();
        response = await fetchData();
      }
      if (!response.ok) {
        throw new CarelinkError(`CareLink answered HTTP ${response.status}`, response.status);
      }
      return parseReading(await response.json());
    },
  };
}
