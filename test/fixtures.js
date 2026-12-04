// Shared test data: a CareLink message and a complete configuration.
import { normalizeConfig } from '../src/config.js';

export const SAMPLE = {
  patientData: {
    lastSG: { sg: 112, datetime: '2026-01-01T10:00:00.000Z' },
    lastSGTrend: 'DOWN',
    activeInsulin: { amount: 1.25 },
    reservoirRemainingUnits: 145,
    medicalDeviceBatteryLevelPercent: 80,
    gstBatteryLevel: 60,
    sensorDurationHours: 100,
    conduitMedicalDeviceInRange: true,
  },
};

export const CONFIG = normalizeConfig({
  username: 'Jane',
  refresh_token: 'r1',
  client_id: 'id',
  client_secret: 'secret',
  mag_identifier: 'mag',
  access_token: 'a1',
});

export const json = (status, body) => ({ ok: status < 400, status, json: async () => body });
