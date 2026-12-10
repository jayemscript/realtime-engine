# Feature 2: Client token issuance

## Prerequisite

Feature 1 is complete. The gateway can authenticate a trusted backend using its app ID and issued credential.

## Goal

Let an authenticated backend request a short-lived token that a client can present when connecting to the realtime gateway.

## HTTP interface

### `POST /v1/client-tokens`

Require the same `X-Realtime-App-Id` and `Authorization: Bearer <credential>` headers as `GET /v1/apps/current`.

Request body:

```json
{"subject":"postman-user"}
```

On success, return `201 application/json`:

```json
{"token":"<signed-jwt>","expires_in":300}
```

The JWT uses HS256 and a process-random signing key. Include standard `iat` and `exp` claims and claims identifying the app, subject, intended client-token audience, and credential ID that issued it. Set expiration to five minutes after issuance. A gateway restart creates a new signing key and invalidates previously issued tokens.

Return `400` for malformed JSON or an empty/invalid subject, and `401` for missing or invalid publisher credentials. Never include signing keys or publisher credentials in responses or logs.

## Postman acceptance

1. Issue a credential using Feature 1.
2. Send `POST /v1/client-tokens` with the valid publisher headers and the example JSON body. Verify `201`, a non-empty token, and `expires_in` of `300`.
3. Repeat with no credential, a wrong credential, and an app ID that does not match. Each returns `401`.
4. Repeat with malformed JSON and an empty subject. Each returns `400`.
5. Restart the gateway and verify the old token is rejected by the authenticated Socket.IO feature when available.

## Unit tests

Verify the issued signature and claims, reject a modified signature, reject expired tokens, reject an incorrect audience, and reject tokens whose issuing credential ID has been superseded.

## Completion criteria

An authenticated publisher can mint a five-minute client token scoped to its app. Token verification is available to the next feature.
