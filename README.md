# realtime-engine

`realtime-engine` is a standalone, headless gateway for authenticated realtime clients. Backend publishers send JSON over HTTP; the gateway forwards each accepted event to connected Socket.IO clients in the same app. The gateway keeps connections and live events in process memory. It does not store events, replay missed events, or call application services.

Current release: `v0.1.5`.

## Requirements

- Rust 1.94 or later
- Redis is optional. When available, Redis shares publish rate-limit counters across gateway processes.

## Start the gateway

From the repository root, run:

```sh
make dev
```

The gateway listens on `0.0.0.0:8080` by default. Use `http://127.0.0.1:8080` for local requests.

Check that it is running:

```sh
curl http://127.0.0.1:8080/health
```

Expected response:

```json
{"status":"ok"}
```

## Configure the gateway

Copy `.env.example` to `.env` in the repository root to customize gateway settings. These variables configure the gateway process:

```dotenv
GATEWAY_BIND=0.0.0.0:8080
GATEWAY_HEARTBEAT_INTERVAL_SECS=15
GATEWAY_CLIENT_TIMEOUT_SECS=30
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=
GATEWAY_MAX_CONNECTIONS=10000
GATEWAY_MAX_CONNECTIONS_PER_APP=2500
GATEWAY_PUBLISH_RATE_LIMIT=600
```

`REDIS_URL` is the address the gateway checks. An empty or missing value uses `redis://localhost:6379`. The gateway starts with in-memory counters and checks Redis in the background every five seconds. It switches to Redis after a counter operation succeeds, falls back to memory when Redis becomes unavailable, and switches back after Redis recovers. A nonempty `REDIS_PASSWORD` overrides the password in the URL.

Redis stores publish counters only. Connections, rooms, polling sessions, and event delivery remain local to each gateway process. During a Redis outage, each process applies its own in-memory quota.

The connection and publish limits must be positive integers. The default publish quota is 600 authenticated attempts per app in each 60-second window. The publish request body limit is fixed at 65,536 bytes.

## Issue an app credential

Issue a credential from the repository root:

```sh
make issue_credential app_name=example_app
```

The command prints the credential once and saves its verification record in `keys/example_app.pem`. Store the printed value securely in your backend environment. Running the command again for the same app rotates its credential; the previous value stops working immediately. A different app name receives a separate credential.

## Configure your backend

The `REALTIME_*` values belong in the backend-for-frontend (BFF) or trusted publisher environment. They do not configure the gateway. Keep `REALTIME_CREDENTIAL_KEY` on the backend; never include it in browser or mobile application code.

```dotenv
REALTIME_ENGINE_URL=http://127.0.0.1:8080
REALTIME_APP_ID=example_app
REALTIME_ENGINE_HEALTH=http://127.0.0.1:8080/health
REALTIME_CREDENTIAL_KEY=<credential-printed-by-the-issue-command>
```

## HTTP API

### Health checks

These endpoints are public:

| Method and path | Purpose | Success response |
| --- | --- | --- |
| `GET /` | Check that the service responds | `200` with `{"service":"realtime-engine","status":"ok"}` |
| `GET /health` | Check gateway health | `200` with `{"status":"ok"}` |

### Check the current app credential

Send `GET /v1/apps/current` with both headers:

```sh
curl --include 'http://127.0.0.1:8080/v1/apps/current' \
  --header 'x-app-id: example_app' \
  --header 'x-api-key: <app-credential>'
```

A matching app ID and credential return `200`. Missing, invalid, rotated, or mismatched credentials return `401`.

### Issue a client token

The trusted backend uses its app credential to request a short-lived client token:

```sh
curl --include --request POST 'http://127.0.0.1:8080/v1/client-tokens' \
  --header 'Content-Type: application/json' \
  --header 'x-app-id: example_app' \
  --header 'x-api-key: <app-credential>' \
  --data '{"subject":"postman-user"}'
```

The `201` response contains a signed client token that expires after five minutes. Give this token to the client that will connect; do not give the app credential to clients.

### Publish a JSON event

The trusted backend publishes to `POST /v1/events` using the app credential:

```sh
curl --include --request POST 'http://127.0.0.1:8080/v1/events' \
  --header 'Content-Type: application/json' \
  --header 'x-app-id: example_app' \
  --header 'x-api-key: <app-credential>' \
  --data '{"event":"order.updated","data":{"order_id":"order-123","status":"shipped"}}'
```

The request must be a JSON object with a nonblank string `event` and a `data` field. `data` can be any JSON value, including an object, array, string, number, boolean, or `null`. Additional fields are preserved. An accepted request returns an empty `202` response. Connected clients in the same app receive the original object as the single argument to the `realtime_event` event. Delivery is live; disconnected clients do not receive replayed events.

## Connect a client

Use Socket.IO client 4.8 or later. The client token is the connection credential. This configuration tries WebSocket first and falls back to HTTP polling:

```js
import { io } from "socket.io-client";

const socket = io("http://127.0.0.1:8080", {
  transports: ["websocket", "polling"],
  tryAllTransports: true,
  auth: { token: clientToken },
});

socket.on("ready", ({ app_id, subject }) => {
  console.log("Connected", app_id, subject);
});

socket.on("realtime_event", (envelope) => {
  console.log("Event received", envelope);
});
```

The `ready` event confirms the authenticated app and subject. Published events arrive separately as `realtime_event`.

## Run tests

```sh
make test
```

## Documentation

Feature specifications and implementation plans are in [`docs/`](docs/). The interactive developer guides are in [`web-app/`](web-app/).
