// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`). The integration returns a
// DECLARATIVE content that the core renders with its own theme and
// translations. Each entry of WIDGETS is keyed by the widget `key`:
//   - get(gladys, { settings, language, units, config }): the content;
//   - action(gladys, { actionKey, params, settings, config }): a tapped button.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, getLastReading, refreshPump } from './devices/pump.js';

const logger = createLogger({ name: 'widgets' });

export const CARELINK_STATUS_WIDGET = 'carelink_status';

const ACTIONS = { REFRESH: 'refresh' };

const TREND_LABELS = {
  3: { en: 'Rising fast', fr: 'Monte vite', de: 'Steigt schnell', es: 'Sube rápido' },
  2: { en: 'Rising fast', fr: 'Monte vite', de: 'Steigt schnell', es: 'Sube rápido' },
  1: { en: 'Rising', fr: 'En hausse', de: 'Steigend', es: 'Subiendo' },
  0: { en: 'Steady', fr: 'Stable', de: 'Stabil', es: 'Estable' },
  '-1': { en: 'Falling', fr: 'En baisse', de: 'Fallend', es: 'Bajando' },
  '-2': { en: 'Falling fast', fr: 'Chute rapide', de: 'Fällt schnell', es: 'Baja rápido' },
  '-3': { en: 'Falling fast', fr: 'Chute rapide', de: 'Fällt schnell', es: 'Baja rápido' },
};

// A tile references a feature by its external_id: read it from the discovery
// payload so the widget and the device never disagree.
const featureId = (gladys, config, key) =>
  gladys.externalIds('pump', pumpPlatformId(config)).feature(key);
const pumpPlatformId = (config) => config.username.toLowerCase() || 'account';

export const WIDGETS = {
  [CARELINK_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${CARELINK_STATUS_WIDGET}`);
      const reading = getLastReading();
      const unit = config.glucose_unit === 'mmol' ? 'mmol/L' : 'mg/dL';
      const supplyColor = (value, limit) =>
        value !== null && value <= limit ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS;
      const items = [
        {
          label: { en: 'Trend', fr: 'Tendance', de: 'Trend', es: 'Tendencia' },
          icon: 'trending-up',
          value: reading ? TREND_LABELS[reading.trend] : '–',
          color: WIDGET_COLORS.NEUTRAL,
        },
      ];
      if (reading) {
        items.push(
          {
            label: {
              en: 'Pump battery',
              fr: 'Batterie pompe',
              de: 'Pumpenakku',
              es: 'Batería bomba',
            },
            icon: 'battery',
            value: reading.pumpBattery === null ? '–' : `${reading.pumpBattery} %`,
            color: supplyColor(reading.pumpBattery, config.battery_low),
          },
          {
            label: {
              en: 'Sensor battery',
              fr: 'Batterie capteur',
              de: 'Sensorakku',
              es: 'Batería sensor',
            },
            icon: 'battery',
            value: reading.sensorBattery === null ? '–' : `${reading.sensorBattery} %`,
            color: supplyColor(reading.sensorBattery, config.battery_low),
          },
        );
      }
      return {
        // Live tiles follow the published states; the computed rows are
        // re-pulled on a nudge (see refreshWidgets) or after the TTL.
        ttl_seconds: 300,
        components: [
          {
            type: 'value',
            label: {
              en: `Glucose (${unit})`,
              fr: `Glycémie (${unit})`,
              de: `Glukose (${unit})`,
              es: `Glucosa (${unit})`,
            },
            icon: 'droplet',
            device_feature: featureId(gladys, config, FEATURE.GLUCOSE),
          },
          {
            type: 'gauge',
            label: { en: 'Reservoir', fr: 'Réservoir', de: 'Reservoir', es: 'Depósito' },
            unit: 'U',
            min: 0,
            max: 300,
            device_feature: featureId(gladys, config, FEATURE.RESERVOIR),
          },
          {
            type: 'value',
            label: {
              en: 'Active insulin',
              fr: 'Insuline active',
              de: 'Aktives Insulin',
              es: 'Insulina activa',
            },
            icon: 'activity',
            device_feature: featureId(gladys, config, FEATURE.ACTIVE_INSULIN),
          },
          { type: 'status', items },
          {
            type: 'button',
            label: {
              en: 'Refresh now',
              fr: 'Actualiser',
              de: 'Jetzt aktualisieren',
              es: 'Actualizar ahora',
            },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH, params: {} },
          },
        ],
      };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${CARELINK_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await refreshPump(gladys, config);
        return {
          en: 'Data refreshed.',
          fr: 'Données actualisées.',
          de: 'Daten aktualisiert.',
          es: 'Datos actualizados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget NOW instead of
 * waiting for the content TTL (after a poll, a config update, a reconnection).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
