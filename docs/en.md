# Medtronic CareLink

Insulin pump and sensor data from Medtronic CareLink

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Medtronic CareLink** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

The integration is **read-only** and reads your CareLink cloud account (no local connection). CareLink has no public API: it uses the unofficial one of the CareLink Connect app, as the Home Assistant integration does.

1. Log in to CareLink once with the carelink-python-client login tool, which writes a `logindata.json` file.
2. Open the **Configuration** tab and paste the account (`username`), the `refresh_token`, `client_id`, `client_secret` and `mag-identifier` values. The access token is optional: it is renewed automatically and the renewed pair is kept in the integration's data volume.
3. Pick your region, the glucose unit (mg/dL or mmol/L) and the thresholds, then save and press **Test the CareLink connection**.

A care partner account also fills in the patient to follow. Tokens are secrets: they are never written to the logs. If CareLink refuses them, the integration shows a disconnected status: log in again and paste new tokens.

## Usage

One device, **Medtronic pump and sensor**, with glucose, trend (-3 to 3), active insulin, reservoir, pump and sensor batteries, remaining sensor life and pump-in-range. Gladys reads it every few minutes (the refresh interval, one minute minimum). Add the features to your dashboards and scenes.

## Scenes and dashboards

- **Trigger `Glucose out of range`**: fires when the glucose enters the low or high zone (thresholds in mg/dL), once per crossing. Variables: `level`, `glucose`, `trend`.
- **Trigger `Supplies running low`**: fires when the reservoir or a battery crosses its threshold. Variables: `supply`, `value`.
- **Scene action `Refresh CareLink data`**: reads now and returns `glucose`, `trend` and `reservoir`.
- **Widget `Diabetes status`**: live glucose, reservoir and active insulin, trend and batteries, and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-medtronic-carelink/issues).

This integration is not a medical device and must not replace your pump's alarms.
