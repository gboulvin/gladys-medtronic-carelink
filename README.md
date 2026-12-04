# Medtronic CareLink

Insulin pump and sensor data from Medtronic CareLink (cloud, read-only): glucose, trend, insulin, reservoir and batteries, with scene triggers, a scene action and a dashboard widget.

_Intégration Medtronic CareLink pour Gladys Assistant._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: first version, in development. CareLink has no public API: the integration follows the unofficial one and has not been run against a real account yet. Follow the progress in the [issues](https://github.com/gboulvin/gladys-medtronic-carelink/issues).

## Install

From Gladys: **Integrations** → external integrations store → **Medtronic CareLink** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/gboulvin/gladys-medtronic-carelink · Open in a codespace: https://codespaces.new/gboulvin/gladys-medtronic-carelink

The Docker image is published by the **Release** workflow as `ghcr.io/gboulvin/gladys-medtronic-carelink:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
