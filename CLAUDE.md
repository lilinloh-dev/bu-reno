# Reno HQ

A couple's home renovation planner: React + Vite app and a Cloudflare Worker (API, Claude connector) with D1, R2 and Workflows. See README.md for setup and layout.

- `npm run build` type-checks the app and the Worker and builds the app. There are no tests or linter.
- Nothing personal (addresses, emails, backups, secrets) goes in this repository.

## Git workflow

- After finishing each task, commit the changes with a clear, descriptive message and push straight to `main`.
- Don't create branches or pull requests unless I explicitly ask for them.

## Feature Log
This repo has a feature log in `src/data/features.json`, rendered in Settings (Home tab → Settings → Feature Log, `src/views/FeatureLog.tsx`) and mirrored in `FEATURES.md`.
Whenever you add, change, or remove a feature (frontend, backend, infra, tooling — anything):
1. Add/update/remove the entry in the data file (keep `id` stable; set status correctly).
2. Add a one-line entry to `changelog` with today's date.
3. Update `lastUpdated` and regenerate FEATURES.md (`npm run features:md`; it also checks ids, categories and that every listed file exists, and sorts the entries; `npm run features:md -- --check` only checks).
Never put secrets or env var values in the log.
