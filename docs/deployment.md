# Deployment guide

## What you need
- Kubernetes 1.27 or later with an ingress controller (the values assume `ingress-nginx`), cert-manager for TLS, a metrics server for scaling, and a network plugin that enforces NetworkPolicy.
- **PostgreSQL 16**, managed, with point-in-time recovery and encrypted storage. **Redis 7** with persistence and `maxmemory-policy noeviction`. The chart does not install either: losing them would lose farm records.
- An S3-compatible bucket, private and encrypted, for photos.
- A domain name.

## First release
1. Create the database and an owner role that may create roles:
   ```sql
   create role ps_owner login createrole password '…'; create database poultrysaathi owner ps_owner;
   ```
2. Create the namespace and the secret. Prefer a secret manager (External Secrets, Sealed Secrets) over typing values.
   ```sh
   kubectl create namespace poultrysaathi-staging
   kubectl -n poultrysaathi-staging create secret generic poultrysaathi \
     --from-literal=DATABASE_URL='postgresql://ps_app:APP_PASSWORD@db-host:5432/poultrysaathi?sslmode=verify-full' \
     --from-literal=MIGRATION_DATABASE_URL='postgresql://ps_owner:OWNER_PASSWORD@db-host:5432/poultrysaathi?sslmode=verify-full' \
     --from-literal=APP_DB_PASSWORD='APP_PASSWORD' \
     --from-literal=JWT_SECRET="$(openssl rand -base64 48)" \
     --from-literal=REDIS_URL='rediss://…'
   ```
   The API and the worker receive only the restricted `ps_app` connection. The owner connection goes to the release job alone.
3. Edit `values-staging.yaml` or `values-production.yaml`: `host`, `config.S3_BUCKET`, `config.S3_REGION`, and any integration.
4. Release:
   ```sh
   helm -n poultrysaathi-staging upgrade --install poultrysaathi deploy/helm/poultrysaathi \
     -f deploy/helm/poultrysaathi/values-staging.yaml \
     --set image.registry=ghcr.io/OWNER/REPO --set image.tag=COMMIT --atomic --wait --timeout 12m
   deploy/scripts/smoke.sh https://staging.farm.example.com
   ```
A job changes the database before new pods start. If it fails, Helm stops and the old version keeps running.

## Automatic releases
`.github/workflows/ci.yml` checks, builds, tests the built images in a browser, scans them with Trivy and pushes them. Then `main` goes to dev and staging, and a tag such as `v1.0.0` goes to production.
1. In GitHub create environments `dev`, `staging` and `production`. Give each a secret `KUBE_CONFIG` and a variable `HOST`. Add a required reviewer to `production`.
2. In each namespace apply `deploy/kubernetes/deployer-rbac.yaml` and make the kubeconfig from that service account. It can change this app in that namespace only.
3. Set the repository variable `DEPLOY_ENABLED` to `true`. Until then nothing is deployed.

A failed rollout or smoke test returns to the previous version by itself. By hand: `helm -n NAMESPACE rollback poultrysaathi`. Database changes are not undone by a rollback, so each migration must work with the previous version: add first, remove one release later.

## Settings
[`.env.example`](../.env.example) explains every setting. Put secrets in the Secret and the rest under `config:` in the values file.

| Integration | Without it | To switch on |
|---|---|---|
| Email | Marked *skipped* in delivery status | `SMTP_URL`, `MAIL_FROM` |
| SMS and WhatsApp | Marked *skipped* | `SMS_WEBHOOK_URL`, `WHATSAPP_WEBHOOK_URL`: a small service of yours that receives `{channel,to,text}` and calls your provider. India requires DLT-registered SMS templates. |
| Web push | In-app only | `npx web-push generate-vapid-keys`, then the three `VAPID_` values |
| Language model | Built-in rules answer from the records | `LLM_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`. Farm facts are then sent to that provider. |
| Weather | On | Open-Meteo's free service is for non-commercial use. Set `WEATHER_API_URL` to a paid plan for business. |

Without email or SMS a user cannot reset a forgotten password alone. Set one of them before going live.

## Monitoring
- Metrics on port 9464 of the API and worker. `monitoring.enabled=true` adds a PodMonitor, alerts and the Grafana dashboard (needs the Prometheus Operator).
- Traces: set `tracing.endpoint` to an OTLP/HTTP collector.
- Logs are JSON lines on standard output with a `requestId`. Collect them with Loki, CloudWatch or similar.
- To see it all locally: `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel:4318 docker compose --profile monitoring up -d`, then http://localhost:3001 (admin / local-only).

## Before real farmers use it
- [ ] TLS works and `http://` redirects to `https://`
- [ ] A restore was tried from last night's backup ([guide](backup-restore.md))
- [ ] Alerts reach a person's phone
- [ ] Password reset works by SMS or email
- [ ] A Marathi and a Hindi speaker, and a veterinarian, have read the texts and guides
- [ ] Privacy notice and consent wording are approved for the Digital Personal Data Protection Act, 2023
