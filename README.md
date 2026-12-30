# MobileProof

MobileProof gives React Native teams auditable local evidence that an app
installs, launches, completes declared journeys, survives configured failure
conditions, and does not leak registered secrets into test artifacts.

It is local-first, MIT licensed, framework-layout agnostic, and powered by
Maestro. It supports Expo, Expo Router, bare React Native, monorepos, iOS
Simulators, Android emulators, and USB-connected Android devices.

## Quick start

```bash
npm install --save-dev mobileproof
npx mobileproof init --ready-id app.ready
npx mobileproof doctor
npx mobileproof run smoke
```

Use an existing stable `testID`, or install `mobileproof-react-native` and add
`<ProofReady />` to the first usable screen.

MobileProof reports one of three evidence levels:

- **Smoke Verified:** configured basic journeys pass.
- **Capability Verified:** declared applicable capabilities have evidence.
- **Release Verified:** strict coverage, required platforms, checks, privacy
  scan, and artifact-bound evidence all pass.

It does not claim that arbitrary software is bug-free. Read [What verification
means](docs/concepts/verification.md) before using a badge as a release gate.

## Commands

```text
mobileproof init       Detect and scaffold a project
mobileproof doctor     Check tools, configuration, and platforms
mobileproof inspect    Print resolved paths, suites, and devices
mobileproof run        Execute a suite
mobileproof rerun      Repeat only prior failed flows
mobileproof coverage   Validate the evidence ledger
mobileproof clean      Remove expired artifacts
```

See the [documentation](docs/index.md), [security model](docs/guide/security.md),
and [architecture](docs/guide/architecture.md).

## Build and test from source

Use Node.js 22.13 or newer on the 22.x line, or Node.js 24, with pnpm 11.18.0.
From the repository root, install the locked workspace dependencies and run
the same checks used for pull requests.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm docs:build
```

For a shorter local check, run `pnpm build` before `pnpm test` so the CLI
can import the compiled workspace packages. Run `pnpm release:check` after
building to compare the CLI version and schema files with their sources.
The full `pnpm check` also runs type checking, lint, documentation link
checks and dependency audits. The audits need registry access.

These commands check the toolkit itself. To exercise a mobile app, use the
[quick start](#quick-start) in that app with a configured device and Maestro.

## Status

`0.1.x` is the implementation preview. Public configuration is versioned, but
the package is not declared 1.0 until both example applications pass the full
cross-platform release gates documented in [ROADMAP.md](ROADMAP.md).
