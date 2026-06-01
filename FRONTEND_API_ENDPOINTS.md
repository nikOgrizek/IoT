# Frontend API Endpoint Reference

This document lists the available endpoints in the current IoT backend and explains how a frontend should call them. It is written as a practical base for building a FaaS-style frontend against the local serverless stack.

## Base URLs

- HTTP API: `http://localhost:9100`
- Lambda invoke endpoint for local testing: `http://localhost:9101`
- DynamoDB Local: `http://localhost:8000`
- ElasticMQ SQS Local: `http://localhost:9324`

For the frontend, use the HTTP API base URL (`http://localhost:9100`). The lambda invoke endpoint is only for local debugging and manual simulation of triggers.

## Authentication and user endpoints

### 1. Register

- Method: `POST`
- Path: `/register`
- Auth: none
- Purpose: Create a new user account.
- Request body:

```json
{
  "email": "user@example.com",
  "password": "Secret123"
}
```

- Frontend usage example:

```ts
await fetch('http://localhost:9100/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
});
```

### 2. Login

- Method: `POST`
- Path: `/login`
- Auth: none
- Purpose: Authenticate a user and receive a JWT token.
- Request body:

```json
{
  "email": "user@example.com",
  "password": "Secret123"
}
```

- Response: `{ "token": "..." }`
- Frontend usage example:

```ts
const res = await fetch('http://localhost:9100/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
});
const { token } = await res.json();
localStorage.setItem('token', token);
```

### 3. Profile

- Method: `GET`
- Path: `/profile`
- Auth: `Authorization: Bearer <token>`
- Purpose: Return the currently authenticated user profile.
- Frontend usage example:

```ts
const token = localStorage.getItem('token');
const res = await fetch('http://localhost:9100/profile', {
  headers: {
    Authorization: `Bearer ${token}`,
  },
});
```

### 4. Logout

- Method: `POST`
- Path: `/logout`
- Auth: none or token, depending on frontend flow
- Purpose: End the session on the frontend.
- Frontend usage example:

```ts
localStorage.removeItem('token');
await fetch('http://localhost:9100/logout', { method: 'POST' });
```

## IoT data endpoints

### 5. Ingest sensor data

- Method: `POST`
- Path: `/sensor-data`
- Auth: currently open in local mode, but can be protected if needed
- Purpose: Submit a sensor reading from an IoT device or a frontend test form.
- Request body:

```json
{
  "deviceId": "esp32-1",
  "temperature": 40,
  "humidity": 20,
  "soilMoisture": 5,
  "light": 200
}
```

- Behavior:
  - Stores the reading in `SensorTable`.
  - Writes a log entry.
  - If values are abnormal, triggers Discord notification immediately.
  - In the queued pipeline, the record can be processed by `processSensorData`.
- Frontend usage example:

```ts
await fetch('http://localhost:9100/sensor-data', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(sensorPayload),
});
```

### 6. History

- Method: `GET`
- Path: `/history?deviceId=esp32-1&limit=10`
- Auth: none or token depending on your security policy
- Purpose: Get recent sensor readings for a device.
- Query parameters:
  - `deviceId` required
  - `limit` optional
- Frontend usage example:

```ts
const res = await fetch('http://localhost:9100/history?deviceId=esp32-1&limit=10');
const data = await res.json();
```

### 7. Statistics

- Method: `GET`
- Path: `/statistics?deviceId=esp32-1&limit=50`
- Auth: none or token depending on your security policy
- Purpose: Return aggregated values for a device.
- Frontend usage example:

```ts
const res = await fetch('http://localhost:9100/statistics?deviceId=esp32-1&limit=50');
const stats = await res.json();
```

## Notification and alerting endpoints

These are mostly backend/internal routes. They are useful for local debugging and pipeline simulation, but they are not usually called directly by the frontend.

### 8. Simulate DynamoDB stream event

- Method: `POST`
- Path: `http://localhost:9101/2015-03-31/functions/greenhouse-iot-dev-processSensorData/invocations`
- Auth: none
- Purpose: Manually invoke the stream processor in local development.
- Example payload:

```json
{
  "Records": [
    {
      "eventName": "INSERT",
      "dynamodb": {
        "NewImage": {
          "deviceId": { "S": "esp32-1" },
          "ts": { "N": "1234567890" },
          "temperature": { "N": "40" },
          "humidity": { "N": "20" },
          "soilMoisture": { "N": "5" },
          "light": { "N": "200" }
        }
      }
    }
  ]
}
```

### 9. Simulate SQS consumer

- Method: `POST`
- Path: `http://localhost:9101/2015-03-31/functions/greenhouse-iot-dev-sendAlerts/invocations`
- Auth: none
- Purpose: Manually invoke the alert consumer and send a Discord notification.
- Example payload:

```json
{
  "Records": [
    {
      "body": "{\"deviceId\":\"esp32-1\",\"ts\":1234567890,\"alert\":{\"type\":\"TEMP_HIGH\",\"value\":40}}"
    }
  ]
}
```

### 10. Direct Discord webhook test

- Method: `POST`
- Path: your Discord webhook URL from `.env`
- Auth: Discord webhook token in the URL
- Purpose: Verify that Discord accepts the embed payload.
- Example payload:

```json
{
  "embeds": [
    {
      "title": "Greenhouse Alert",
      "color": 16711680,
      "fields": [
        { "name": "Device ID", "value": "esp32-1", "inline": true },
        { "name": "Alert Type", "value": "TEMP_HIGH", "inline": true },
        { "name": "Value", "value": "40", "inline": true }
      ]
    }
  ],
  "username": "Greenhouse Monitor"
}
```

## Scheduled functions

The following are not frontend-called endpoints. They are scheduled backend jobs defined in `serverless.yml`.

- `checkThresholds` — runs every 5 minutes.
- `monitorLogs` — runs every 10 minutes.

## Frontend implementation pattern

For a frontend app, keep a single API helper module that:

1. Stores the JWT token in `localStorage` after login.
2. Adds `Authorization: Bearer <token>` to protected requests.
3. Uses `http://localhost:9100` as the API base URL.
4. Calls the endpoints above through small wrapper functions.

Example helper shape:

```ts
const API_BASE = 'http://localhost:9100';

export async function apiPost(path: string, body: unknown, token?: string) {
  return fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}
```

## Notes for local development

- Run the stack with `npm run start:dev`.
- Use the Postman collection `Greenhouse-IoT.postman_collection.json` to test the routes quickly.
- If you post abnormal sensor data, Discord notifications should be sent immediately.
- If you want the full stream path, invoke `processSensorData` and `sendAlerts` through the lambda port during local testing.
