# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.0] - 2026-12-04

### Added

- First version of the Medtronic CareLink integration, created from the Gladys JavaScript template.
- Read-only pump and sensor device (glucose, trend, active insulin, reservoir, batteries, sensor life, pump in range), read from the CareLink cloud with token renewal kept under `/data`.
- Scene triggers `glucose_out_of_range` and `supplies_low`, scene action `refresh_data`, dashboard widget `carelink_status`, and a connection test button.
- English, French, German and Spanish texts in the manifest and the documentation.

### Changed

- The SDK `@gladysassistant/integration-sdk` is at its latest version, 0.16.1.
- The transport is cloud only.

### Removed

- The template demonstration devices, the Open-Meteo weather example, and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-medtronic-carelink/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/gboulvin/gladys-medtronic-carelink/releases/tag/v1.1.0
