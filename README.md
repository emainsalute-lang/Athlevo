# Academy Hub

A multi-sport academy application built with Next.js 16, React 19, TypeScript, Zod, and a Hono API. Records persist in SQLite locally and Cloudflare D1 when hosted. This is a single academy workspace; individual staff roles and invitations are not implemented.

## Run locally

Use Node.js 22.13 or newer (Node.js 24 recommended), then:

```sh
npm install
npm run dev:api
```

In a second terminal:

```sh
npm run dev
```

Open http://127.0.0.1:3000. The API runs on port 8787 and initializes the local database at `outputs/academy.sqlite`. Do not delete that file unless you intend to erase local records. The local development API listens only on loopback and has no account authentication.

## Features

- 38 editable sport templates, plus custom sports, age categories, and disciplines.
- Athlete profiles, divisions, competition levels, classifications, guardian contacts, and coach notes.
- Team rosters restricted to compatible sports and categories.
- Training sessions and present/absent/excused attendance.
- Athlete video links, JSON backup/restore, CSV export, and import from the earlier browser workspace.
- Server validation, revision-based conflict detection, and a database audit history.

Category templates are starting points, not official federation rules. Video files remain at the linked provider. A fresh database contains sport templates and no invented athlete records.

## Code structure

- `app/`: Next.js App Router pages and styles.
- `components/`: React application views and reusable typed forms.
- `lib/`: shared types, Zod validation, sport templates, and API client.
- `server/`: Hono API, local SQLite adapter, and hosted Worker entrypoint.
- `migrations/`: schema for local SQLite initialization.
- `drizzle/`: matching hosted D1 migration and journal.
- `tests/`: TypeScript domain and SQLite-backed API checks.
- `legacy/`: preserved source from the earlier prototype for reference.

## Validate and build

```sh
npm run typecheck
npm test
npm run build
```

Next.js builds the React application into `out/`. The hosting build bundles those generated assets and the API into `dist/server/index.js`. Generated HTML is a normal framework build output; the application source is React/TypeScript. `.openai/hosting.json` declares the D1 binding. The Sites publication workflow applies hosted migrations and preserves private access. Local and hosted databases are separate.

Workspace requests are capped at 2 MB. The current API commits a validated workspace document in one optimistic transaction; larger deployments should move to paginated record-level endpoints. Site access controls protect the hosted single academy. A public SaaS launch needs tenant isolation, staff authentication and roles, and an appropriate media storage workflow.
