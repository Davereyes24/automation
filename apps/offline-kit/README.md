# Offline kit

Runs the three apps in this folder on one computer with no internet: Doer Daily Report, Doer GO and the Playbook Hub.

- `server/supabase.mjs` and `rest.mjs`: a small local stand-in for Supabase on PGlite (Postgres in WebAssembly). It covers sign-in, the Data API, row-level security, functions and live updates.
- `server/daily.mjs`: runs the Daily Report's Vercel handlers with a local Postgres in place of Neon.
- `server/start.mjs`: starts everything and blocks every request to an outside address.
- `server/offline-ai.mjs`: fixed rules and templates that replace the AI services.
- `server/seed.mjs`: invented sample people and records.
- `db/`: database pieces the Playbook Hub repo was missing, rebuilt from the app's type file.

This is source for reading. The packaged Windows build, which bundles the built apps and Node, is not in the repo.
