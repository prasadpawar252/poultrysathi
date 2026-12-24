# API

The full description, with request fields, is in [openapi.json](openapi.json). With `API_DOCS=true` the API serves it as a page at `/api/docs`.

- Sign in with `POST /api/v1/auth/login` and send `Authorization: Bearer <accessToken>`. The refresh token stays in an http-only cookie.
- Errors are `{ code, message, details, requestId }`. Codes are stable; the app translates them.
- Send `X-Client-Id: <uuid>` with every POST. Repeating the same id returns the first result and never saves twice.
- Edits send the `version` that was read. A newer version answers 409 with the current record.
- Dates are `YYYY-MM-DD` in the business time zone. Weights are kg unless the name ends in `G`. Money is in rupees.
- `/api/v1/r/:key` lists, creates and edits simple registers (farms, sheds, products, customers and others) with the same rules for permission, business separation and audit.

## Health

| Method | Path |
|---|---|
| GET | `/api/v1/health/live` |
| GET | `/api/v1/health/ready` |

## auth

| Method | Path |
|---|---|
| POST | `/api/v1/auth/register` |
| POST | `/api/v1/auth/login` |
| POST | `/api/v1/auth/refresh` |
| POST | `/api/v1/auth/logout` |
| POST | `/api/v1/auth/forgot` |
| POST | `/api/v1/auth/reset` |

## account

| Method | Path |
|---|---|
| GET | `/api/v1/me` |
| PATCH | `/api/v1/me` |
| POST | `/api/v1/me/password` |
| GET | `/api/v1/me/sessions` |
| DELETE | `/api/v1/me/sessions/{id}` |
| PATCH | `/api/v1/tenant` |
| GET | `/api/v1/users` |
| POST | `/api/v1/users` |
| PATCH | `/api/v1/users/{id}` |
| GET | `/api/v1/audit` |

## platform

| Method | Path |
|---|---|
| GET | `/api/v1/platform/tenants` |

## master data

| Method | Path |
|---|---|
| GET | `/api/v1/r/{key}` |
| POST | `/api/v1/r/{key}` |
| GET | `/api/v1/r/{key}/{id}` |
| PATCH | `/api/v1/r/{key}/{id}` |

## poultry

| Method | Path |
|---|---|
| GET | `/api/v1/batches` |
| POST | `/api/v1/batches` |
| GET | `/api/v1/batches/{id}` |
| GET | `/api/v1/batches/{id}/timeline` |
| GET | `/api/v1/batches/{id}/days` |
| POST | `/api/v1/batches/{id}/status` |
| POST | `/api/v1/batches/{id}/transfer` |
| POST | `/api/v1/daily-records` |
| PUT | `/api/v1/daily-records/{id}` |
| POST | `/api/v1/quick-entries` |

## workforce

| Method | Path |
|---|---|
| GET | `/api/v1/workforce/dashboard` |
| GET | `/api/v1/attendance` |
| POST | `/api/v1/attendance` |
| GET | `/api/v1/attendance/month` |
| GET | `/api/v1/attendance/mine` |
| POST | `/api/v1/attendance/check` |
| GET | `/api/v1/leaves` |
| POST | `/api/v1/leaves` |
| POST | `/api/v1/leaves/{id}/decision` |
| GET | `/api/v1/payslips` |
| POST | `/api/v1/payroll/run` |
| POST | `/api/v1/payslips/{id}/adjust` |
| POST | `/api/v1/payslips/{id}/approve` |
| POST | `/api/v1/payslips/{id}/pay` |
| GET | `/api/v1/tasks` |
| POST | `/api/v1/tasks` |
| POST | `/api/v1/tasks/{id}/act` |
| POST | `/api/v1/employees/{id}/link` |

## inventory

| Method | Path |
|---|---|
| GET | `/api/v1/stock` |
| GET | `/api/v1/stock/ledger` |
| POST | `/api/v1/stock/opening` |
| POST | `/api/v1/stock/issue` |
| POST | `/api/v1/stock/transfer` |
| POST | `/api/v1/stock/wastage` |
| POST | `/api/v1/stock/count` |
| GET | `/api/v1/purchase-orders` |
| POST | `/api/v1/purchase-orders` |
| POST | `/api/v1/purchase-orders/{id}/act` |
| POST | `/api/v1/goods-receipts` |
| GET | `/api/v1/cold-chain` |
| POST | `/api/v1/cold-chain` |
| POST | `/api/v1/lots/{id}/review` |
| POST | `/api/v1/health-programmes/{id}/authorize` |
| GET | `/api/v1/health/due` |
| GET | `/api/v1/health/history` |
| POST | `/api/v1/health/administrations` |

## hatchery

| Method | Path |
|---|---|
| GET | `/api/v1/hatchery/dashboard` |
| GET | `/api/v1/egg-lots` |
| POST | `/api/v1/egg-lots` |
| POST | `/api/v1/egg-lots/{id}/discard` |
| GET | `/api/v1/incubations` |
| POST | `/api/v1/incubations` |
| POST | `/api/v1/incubations/{id}/readings` |
| POST | `/api/v1/incubations/{id}/candling` |
| POST | `/api/v1/incubations/{id}/transfer` |
| POST | `/api/v1/incubations/{id}/hatch` |
| GET | `/api/v1/chick-batches` |
| GET | `/api/v1/chick-batches/{id}/trace` |

## commerce

| Method | Path |
|---|---|
| GET | `/api/v1/sales` |
| POST | `/api/v1/sales` |
| POST | `/api/v1/sales/{id}/cancel` |
| POST | `/api/v1/payments` |
| POST | `/api/v1/expenses` |
| POST | `/api/v1/ledger/{id}/reverse` |
| GET | `/api/v1/ledger` |
| GET | `/api/v1/finance/summary` |
| GET | `/api/v1/finance/batches` |
| GET | `/api/v1/deliveries` |
| POST | `/api/v1/deliveries` |
| POST | `/api/v1/deliveries/{id}/status` |
| POST | `/api/v1/deliveries/{id}/proof` |

## insight

| Method | Path |
|---|---|
| GET | `/api/v1/home` |
| POST | `/api/v1/tasks/plan` |
| POST | `/api/v1/shed-readings` |
| GET | `/api/v1/shed-readings` |
| POST | `/api/v1/weather/refresh` |
| GET | `/api/v1/notifications` |
| POST | `/api/v1/notifications/read` |
| GET | `/api/v1/push/key` |
| POST | `/api/v1/push/subscribe` |
| GET | `/api/v1/sops` |
| POST | `/api/v1/sops` |
| POST | `/api/v1/sops/complete` |
| POST | `/api/v1/files` |
| GET | `/api/v1/files` |
| GET | `/api/v1/files/{id}` |
| DELETE | `/api/v1/files/{id}` |

## advisor

| Method | Path |
|---|---|
| POST | `/api/v1/ai/ask` |
| GET | `/api/v1/ai/conversations` |
| GET | `/api/v1/ai/conversations/{id}` |
| POST | `/api/v1/ai/recommendations/{id}` |

## reports

| Method | Path |
|---|---|
| GET | `/api/v1/reports` |
| GET | `/api/v1/reports/{name}` |
