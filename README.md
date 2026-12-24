# PoultrySaathi

**Your Farm. Your Birds. Your Saathi.** Farm, hatchery, workforce and business management for poultry farmers, in English, Marathi and Hindi. Simple Mode is for a first-time smartphone user; Professional Mode is for a commercial company. Both use the same records.

## Try it on one computer
```sh
docker compose up --build                       # http://localhost:3000
docker compose --profile demo run --rm demo     # sample farm: phone 9000000001, password demo-saathi
```
The sample farm is labelled as a demonstration on every screen.

## Develop
Needs Node 22, PostgreSQL 16 and Redis 7.
```sh
npm ci && cp .env.example .env                  # then set the values and export them:  set -a; . ./.env; set +a
npm run build -w @ps/shared && npm run build -w @ps/api
(cd apps/api && npx prisma migrate deploy && node dist/db/post-migrate.js)
npm start -w @ps/api      # and, in other terminals:  npm run worker -w @ps/api ;  npm run dev -w @ps/web
```
| Check | Command |
|---|---|
| Lint and types | `npm run lint`, `npm run typecheck` |
| Calculations, voice, translations | `npm test -w @ps/shared` |
| Business flows, security, separation of businesses | `npm test -w @ps/api` (creates and uses database `poultrysaathi_test`) |
| Browser, offline, accessibility | `npm run e2e` (needs the running system; raise `LOGIN_ATTEMPTS_PER_MINUTE`) |

## Documents
| | |
|---|---|
| [Specification and architecture](docs/SPECIFICATION.md) | [Database diagrams](docs/er-diagram.md) |
| [API](docs/api.md) and [OpenAPI file](docs/openapi.json) | [Deployment](docs/deployment.md) |
| [Backup and restore](docs/backup-restore.md) | [Administration](docs/admin.md) |
| [Readiness report](docs/readiness.md) | [Printed user guides](docs/guides) in three languages |

## Layout
`apps/api` server and worker · `apps/web` app · `packages/shared` calculations, permissions, forms, translations · `deploy` Docker, Helm, monitoring, scripts
