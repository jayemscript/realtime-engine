# Feature 1: Bootstrap and app credentials

## Goal

Start a headless Rust HTTP service with public root and health checks, plus app-scoped credentials that a trusted backend can use to authenticate. This feature has no WebSocket or realtime behavior.

## Configuration

Keep the BFF-facing environment variables from the project setup:

```dotenv
REALTIME_ENGINE_URL=http://127.0.0.1:8080
REALTIME_APP_ID=example_app
REALTIME_ENGINE_HEALTH=http://127.0.0.1:8080/health
REALTIME_CREDENTIAL_KEY=<credential printed by make issue_credential>
```

The gateway listener uses `GATEWAY_BIND`, defaulting to `0.0.0.0:8080`. `REALTIME_ENGINE_URL` and `REALTIME_ENGINE_HEALTH` are client-side URLs and do not configure the listener.

## HTTP interface

### `GET /`

Public liveness check. Return `200 application/json`, for example:

```json
{"service":"realtime-engine","status":"ok"}
```

### `GET /health`

Public health check. Return `200 application/json` while the process is serving requests, for example:

```json
{"status":"ok"}
```

### `GET /v1/apps/current`

Authenticate the trusted backend using both headers:

```http
X-Realtime-App-Id: example_app
Authorization: Bearer <credential>
```

Return `200` with `{"app_id":"example_app"}` when the app and credential match. Return `401` for absent, malformed, invalid, revoked, or mismatched credentials. Do not return credential material in responses.

## Credential issuance and rotation

Implement `make issue_credential app_name=example_app`. It creates or rotates that app's record in `keys/example_app.pem` and prints the credential exactly once for the operator to put in the BFF environment. Repeating the command atomically replaces the record. The previous credential stops authenticating immediately, including in an already running gateway. A different valid app name receives a separate record.

Preserve the requested credential shape, `id.secret`. Generate a random 16-byte ID encoded as lowercase hexadecimal and a random 32-byte secret encoded as unpadded base64url. Store the ID and a cryptographic digest of the secret in the PEM record. Compare credential material without timing-sensitive string equality. Validate app names before constructing file paths. Reject empty names, path separators, unsupported characters, and Windows reserved device names.

Update `make dev` and `make test` to run `cargo run` and `cargo test`, since the current example scripts are not part of this initial standalone setup. Keep generated keys ignored by Git.

## Postman acceptance

Start the service with `cargo run` and use `http://127.0.0.1:8080` as the base URL.

1. Send `GET /` and `GET /health`. Both return `200` JSON.
2. Send `GET /v1/apps/current` without headers. It returns `401`.
3. Run `make issue_credential app_name=example_app`, then send the app ID and printed credential in the headers. It returns `200` and the app ID.
4. Issue the credential again while the service remains running. The new value succeeds and the old value returns `401`.
5. Issue a credential for `another_app`. Its matching app ID and key succeed, while crossing either value between the two apps returns `401`.
6. Try an invalid app name such as `../other` and a Windows reserved name such as `con`. The command fails without writing outside `keys/`.

## Unit tests

Cover accepted and rejected app names, credential parsing, correct secret verification, wrong secret rejection, and credential rotation. Rotation must leave a valid record even if writing the new record fails partway.

## Completion criteria

The service starts, both public checks respond, and credential issuance, authentication, rotation, and app isolation work. There is no WebSocket endpoint or event routing in this feature.
