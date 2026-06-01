# Greenhouse IoT — Implementation Summary

This document describes the current implementation, main supported features, where they are implemented in the repository, which event types are used, and how to run and test the system locally.

## Overview

The project implements a small serverless IoT backend (local-emulated) that supports authentication, ingestion of sensor data, alert detection, asynchronous processing via a message queue, scheduled jobs, and Discord notifications. Local emulators (DynamoDB Local and ElasticMQ) are used together with `serverless-offline` for development and testing.

## Five main functionalities

1. Authentication and User Management
   - What: User registration, login, profile and logout endpoints with JWT-based flows.
   - Implemented by: `src/handlers/auth.*` (functions: `register`, `login`, `profile`, `logout`)
   - Config: Exposed in `serverless.yml` under `register`, `login`, `profile`, `logout` events (HTTP API)

2. IoT Data Ingestion and Analytics
   - What: Accept sensor payloads (temperature, humidity, soil moisture, light), store them, and provide history and statistics endpoints.
   - Implemented by: `src/handlers/sensors.js` (function: `ingestSensorData`) and `src/handlers/analytics.*` (`history`, `statistics`).
   - Events: HTTP API `POST /sensor-data` for ingestion.

3. Alerting and Notifications
   - What: Detect abnormal readings (thresholds), create alert logs, and send notifications to Discord. Alerts can be sent immediately on ingestion and also via the queued pipeline.
   - Implemented by: `src/handlers/sensors.processSensorData`, `src/handlers/alerts.sendAlerts`, and `src/lib/notify.js` (Discord helper).
   - Behavior: `processSensorData` converts sensor DB changes into alert messages pushed to SQS; `sendAlerts` reads SQS, writes `LogsTable` entries, and calls Discord webhook. `ingestSensorData` also does immediate checks and calls `sendDiscordAlert` for instant notifications.

4. Asynchronous Processing (Message Queue)
   - What: Use SQS (ElasticMQ locally) to decouple detection from notification and enable reliable retries/backpressure.
   - Implemented by: Dockerized ElasticMQ, `scripts/create-resources.js` to create queue, environment variable `ALERTS_QUEUE_URL`, and `src/handlers/alerts.sendAlerts` which consumes queue messages.
   - Events: SQS messages trigger `sendAlerts` (configured as an SQS event in `serverless.yml`).

5. Monitoring, Logs and Scheduled Jobs
   - What: Persist logs to `LogsTable`, run periodic checks (cron) for stale sensors and monitor logs; scheduled functions also exercise threshold checks.
   - Implemented by: `src/handlers/logs.js` (monitoring), `src/handlers/schedules.js` (scheduled checks), `LogsTable` resource in `serverless.yml`.
   - Events: Scheduled (cron) events defined in `serverless.yml` for `checkThresholds` and `monitorLogs`.

## Event types used (from requested list)

- Data changes (DynamoDB Streams): `processSensorData` is configured as a DynamoDB stream consumer on `SensorTable` and converts new sensor items into alerts.
- Messages and notifications (SQS): `sendAlerts` consumes messages from the `AlertsQueue` (ElasticMQ locally); producers include `processSensorData`.
- Time events (cron): `checkThresholds` and `monitorLogs` run on schedules (e.g., every 5 and 10 minutes) and are defined in `serverless.yml`.
- Logs and monitoring events: `monitorLogs` inspects `LogsTable` and can trigger actions based on log analysis.
- User events: Authentication endpoints (`register`, `login`) are user-driven HTTP events.
- IoT events: `ingestSensorData` receives IoT device data via HTTP POST and writes to `SensorTable`.

Not implemented or only partially implemented from the list:
- Storage & files (S3-like) is not implemented.
- DevOps/CI events are not implemented.
- Integrations: only Discord webhook is implemented as an external integration consumer.

## Key files and where logic lives

- `serverless.yml` — function definitions, events (http, stream, sqs, schedule), resources (DynamoDB tables and SQS queue) and offline ports.
- `src/handlers/auth.*` — authentication flows.
- `src/handlers/sensors.js` — `ingestSensorData` (HTTP) and `processSensorData` (DynamoDB stream) logic.
- `src/handlers/alerts.js` — `sendAlerts` SQS consumer that writes `LogsTable` entries and calls the notify helper.
- `src/lib/notify.js` — Discord webhook helper used by both immediate and queued paths.
- `docker-compose.yml` — runs DynamoDB Local and ElasticMQ for local testing.
- `scripts/create-resources.js` — creates DynamoDB tables and SQS queue on local endpoints.
- `Greenhouse-IoT.postman_collection.json` — Postman collection with requests to exercise auth, sensors, analytics and alert invocations.

## Local run & test instructions

1. Copy or edit `.env` and set `DISCORD_WEBHOOK_URL` to your webhook URL. Ensure `DYNAMODB_ENDPOINT` and `SQS_ENDPOINT` are correct for local emulators.

2. Start emulators and serverless offline:

```powershell
npm run start:dev
```

This will:
- `docker compose up -d` (DynamoDB Local on `http://localhost:8000`, ElasticMQ on `http://localhost:9324`)
- create tables and the alerts queue (script prints `ALERTS_QUEUE_URL`)
- start `serverless-offline` HTTP on `http://localhost:9100` and lambda port on `http://localhost:9101`.

3. Test flows (Postman):
- Use the Postman collection `Greenhouse-IoT.postman_collection.json`.
- To test immediate notifications: POST a high-alert payload to `http://localhost:9100/sensor-data` — ingestion logic will both store the item and (if thresholds exceeded) call the Discord webhook immediately.
- To test the queued pipeline: either invoke `processSensorData` via lambda (simulate DynamoDB stream) or send a message to the alerts queue and then invoke `sendAlerts` via lambda port. Use `Alerts -> Invoke sendAlerts (lambda port)` in Postman.
- To test direct Discord webhook: use `Alerts -> Send Discord Webhook (embed)` request in the collection (posts directly to the webhook URL).

## What has been validated

- Verified that `sendAlerts` can be invoked via the lambda port and that a Discord notification was sent and logged in `LogsTable`.
- Verified that `ingestSensorData` stores items in `SensorTable` and that the immediate-notify path writes an `alert` log entry and triggers the Discord webhook.
- Resolved local port conflicts for serverless-offline lambda port and ensured reliable emulator startup.

## Recommendations & next steps

- If you want the full stream → SQS → sendAlerts path to run automatically when posting to `/sensor-data` (without manual lambda invoke), I can add a small helper that triggers the `processSensorData` lambda after each ingestion (or set up a plugin to auto-forward DynamoDB Local streams to the offline lambda).
- Migrate AWS SDK v2 → v3 for long-term maintenance.
- Add S3-like storage emulation if file events are required.
- Add rate-limiting / suppression to notifications to avoid alert storms (debounce or aggregate alerts per device/time window).

---
If you want, I can (A) add an automatic forwarder so DB writes trigger `processSensorData` locally, (B) add S3/file storage emulation, or (C) migrate AWS SDK to v3 next. Tell me which to implement next.
