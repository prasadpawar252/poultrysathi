# PoultrySaathi: specification and architecture

> Your Farm. Your Birds. Your Saathi.

## Two promises
1. **Simple outside.** A first-time smartphone user records a day's work with pictures, big buttons or voice, in Marathi, Hindi or English.
2. **Powerful inside.** The same records feed ledgers for birds, stock and money that a commercial company can audit.

## Shape
A modular monolith. One API image runs as the HTTP server, the background worker, or the one-off migration job.

```mermaid
flowchart LR
  Phone["PWA (Next.js)\nIndexedDB outbox"] -->|same-origin /api| Web[Next.js server]
  Web -->|proxy| API[NestJS API]
  API --> PG[(PostgreSQL + RLS)]
  API --> S3[(S3-compatible storage)]
  Worker[BullMQ worker] --> PG
  Worker --> Redis[(Redis)]
  API --> Redis
  API -. adapter .-> LLM[LLM]
  Worker -. adapter .-> Ext[Weather, email, web push, SMS, WhatsApp]
```

| Domain | API folder | Owns |
|---|---|---|
| Identity | `auth` | tenants, users, memberships, sessions |
| Farm + poultry | `poultry` | batches, bird ledger, daily records, performance |
| Workforce | `workforce` | attendance, leave, payroll, tasks |
| Inventory + health | `inventory` | lots, balances, stock ledger, purchasing, administration, cold chain |
| Hatchery | `hatchery` | egg lots, incubation, hatch, chick batches, traceability |
| Logistics + finance | `commerce` | deliveries, proof, sales, payments, ledger, profit |
| Insight | `insight` | dashboard, advisor, voice, reports, notifications |
| Master data | `resources` | one permission-checked CRUD engine driven by `packages/shared/src/resources.ts` |

## Decisions
- **Separate classification attributes.** Production purpose, stage, sex, breed and egg shell colour are separate columns. A purpose is a tenant row (`PoultryCategory`) with behaviour flags (`tracksEggs`, `tracksSex`, ...), so a new category needs no schema change. Cockerel categories have shell colour *Not applicable*.
- **Ledgers, not counters.** `BirdMovement`, `StockMovement`, `EggMovement` and `LedgerEntry` are append-only (database triggers reject UPDATE and DELETE). A correction adds a reversing row and an audit record.
- **One transaction per request.** An interceptor opens a transaction and sets `app.tenant_id`; PostgreSQL row-level security applies to every tenant table. The API connects as a role that is neither owner nor superuser. Because foreign keys bypass RLS, every referenced id in a request is also looked up inside the tenant.
- **Idempotency.** Any POST may carry `X-Client-Id`. The response is stored in the same transaction, so an offline retry returns the first result and never double counts.
- **No invented standards.** Breed targets, feed quantities, temperatures and vaccination programmes are empty until the user enters them with a source. Vaccination items need veterinarian authorization before they create tasks.
- **AI explains, code calculates.** The advisor receives facts from the calculation services. Without an LLM key a rule-based explainer answers from the same facts and labels itself.

## Formulas
Implemented in `packages/shared/src/calc.ts` with unit tests.

| Measure | Formula |
|---|---|
| Live birds | opening + incoming − mortality − culling − outgoing |
| Daily mortality % | deaths ÷ opening birds of that day |
| Cumulative mortality % | total deaths ÷ (birds placed + transferred in) |
| Livability % | 100 − cumulative (mortality + culling) % |
| Average daily gain | (last average weight − first average weight) ÷ days between |
| FCR | feed consumed (kg) ÷ **live weight gain** of birds alive now plus birds sold (kg). Weight of dead and culled birds is **excluded** from the denominator, so mortality makes FCR worse. Birds transferred out are excluded; FCR is flagged as incomplete when a batch had transfers. |
| Uniformity % | share of sampled birds within ±10% of the sample mean; needs at least 30 individual weights |
| Hen-day % | eggs ÷ hens alive that day |
| Hen-housed % | total eggs ÷ (hens housed × days in period) |
| Fertility % | fertile ÷ eggs candled |
| Hatchability of eggs set | chicks hatched ÷ eggs set |
| Hatchability of fertile eggs | chicks hatched ÷ fertile eggs |
| Stock cover | stock ÷ average daily consumption over days that have records in the last 7 |

Every result carries `missing[]`, which names absent inputs instead of guessing.

## Navigation
- **Simple mode:** Home (birds, deaths, feed, eggs, today's work) → big picture tiles → one question per screen → confirm → saved.
- **Professional mode:** grouped sidebar: Farm, Hatchery, People, Stock, Business, Insight.

## API conventions
`/api/v1`, JSON, OpenAPI at `/api/docs`. Errors are `{ code, message, details }`; the client translates `code`.
