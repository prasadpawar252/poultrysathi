# Production-readiness report

Date: 24/12/2026. Version 0.1.0.

**Verdict: ready for a supervised pilot with a few farms. Not yet ready for open public release.** The software runs end to end and its tests pass. What is missing is mostly outside the code: a real cluster, real message providers, and review by native speakers, a veterinarian and an accountant.

## What was tested
| Check | Result |
|---|---|
| Calculations, voice sentences, translations | 46 of 46 pass |
| Business flows, security and separation of businesses, on a real PostgreSQL | 41 of 41 pass |
| Browser journeys on the Docker system: registration in Marathi, daily record, voice, offline and conflict, purchase to delivery, eggs to chicks, attendance and salary, worker view, report files | 16 of 16 pass |
| Accessibility rules (axe) on 16 screens in Simple light and Professional dark | No errors |
| Reports: 24 reports as PDF, Excel and CSV in Marathi | All produced |
| Backup and restore | All 77 tables identical by checksum |
| Security scan of the images (Trivy, high and critical with a known fix) | None in the API, web and release images |
| Helm chart | Accepted by a Kubernetes 1.34 API server for dev and staging values, with the *restricted* pod rules. Production values pass schema checks. |
| Containers under the chart's restrictions (not root, read-only disk, no privileges) | All start and pass the smoke test |
| Metrics, alerts, dashboard, traces | Seen working in Prometheus, Grafana and Tempo |

Voice was tested with simulated speech results, not with recordings of real farmers.

## Not proven yet
These could not be tried where the software was built. Do them in staging.
1. **Pods running on a real cluster.** The chart was accepted, but automatic scaling, network rules, TLS and rollback have not run on a live cluster.
2. **Automatic deployment.** On GitHub the checks, image builds, browser tests, security scan and image upload have run and passed. The steps that deploy to a cluster have not run, because no cluster is connected.
3. **Real providers.** Email, SMS, WhatsApp, web push, S3, live weather and the language model have adapters but have not been called with real accounts.
4. **Load.** There was no test with thousands of users.
5. **Real phones.** Tests used Chrome at phone size. Try cheap Android phones and Safari.

## Needs a person's judgement
- **Language:** the Marathi and Hindi were written by an AI. A native speaker who knows farming should read them.
- **Veterinarian:** read the 28 work guides and the texts about sick birds.
- **Accountant or labour adviser:** GST invoices, overtime, advance recovery and statutory deductions (PF, ESI) for your state. PF and ESI are not calculated.
- **Privacy:** consent wording, privacy notice and how long to keep data under the Digital Personal Data Protection Act, 2023.
- **Independent security test** before public release.

## Known limits
| Limit | Effect | Suggested next step |
|---|---|---|
| No sign-in by OTP | Phone and password only | Add after choosing an SMS provider |
| Phone numbers are not verified at registration | Someone can register another person's number | Same as above; do this before public release |
| Sensors have an API entry point but no device login | Readings are typed, or sent by software that signs in as a user | Add device keys when you choose the hardware |
| Stock cannot be reserved for a planned vaccination | The plan warns when stock is short but does not hold it | Later release |
| The advisor finds documents by words, not by meaning | A question in other words can miss an uploaded guide | Add semantic search if guides grow |
| Reports are made while the person waits | Very large farms may wait | Move to the worker |
| No automatic deletion of old data, and a business cannot be deleted from a screen | Must be done by the database owner, because history is protected from deletion | Decide the retention rule first |
| Speech uses the browser's own service | The sound may go to the browser's maker. The app says so. | Offer a provider with a contract |

## The 23 deliverables
| # | Item | Where |
|---|---|---|
| 1, 2 | Frontend, backend | `apps/web`, `apps/api`, `packages/shared` |
| 3, 4, 5 | Schema, migrations, Prisma models | `apps/api/prisma` |
| 6 | API documentation | `docs/api.md`, `docs/openapi.json` |
| 7 | Seed data | `apps/api/src/db/seed.ts` (labelled as demonstration) |
| 8 | Tests | `packages/shared/src/*.test.ts`, `apps/api/test`, `apps/web/e2e` |
| 9, 10 | Dockerfiles, Compose | `deploy/docker/Dockerfile`, `docker-compose.yml` |
| 11, 12 | Helm, Kubernetes | `deploy/helm/poultrysaathi`, `deploy/kubernetes` |
| 13 | CI/CD | `.github/workflows` |
| 14 | Environment example | `.env.example` |
| 15, 16 | Architecture, ER diagrams | `docs/SPECIFICATION.md`, `docs/er-diagram.md` |
| 17, 18, 19 | Deployment, backup, administration | `docs/deployment.md`, `docs/backup-restore.md`, `docs/admin.md` |
| 20, 21, 22 | Farmer, worker, hatchery guides | `docs/guides`, each in 3 languages |
| 23 | This report | `docs/readiness.md` |
