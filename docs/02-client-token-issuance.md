# Feature 2: Client token issuance

## Prerequisite

Feature 1 is complete. The gateway can authenticate a trusted backend using its app ID and issued credential.

## Goal

Let an authenticated backend request a five-minute token that a client can present when connecting to the realtime gateway. This release delivers HTTP issuance and a Rust verifier for [Feature 3](03-authenticated-socket-io.md).

## HTTP interface

### `POST /v1/client-tokens`

Require the same `x-app-id` and `x-api-key` headers as `GET /v1/apps/current`.

Send an `application/json` request body.

```json
{"subject":"postman-user"}
```

On success, return `201 application/json` with `Cache-Control: no-store`.

```json
{"token":"<signed-jwt>","expires_in":300}
```

`subject` is a case-sensitive string supplied by the authenticated publisher. Accept up to 256 UTF-8 bytes. Reject empty or whitespace-only values and control characters. Preserve the accepted value exactly in the token.

| Result | Response |
| --- | --- |
| Missing, invalid, rotated, or mismatched publisher credentials | `401` with `{"error":"unauthorized"}` |
| Missing or invalid JSON or subject after publisher authentication | `400` with `{"error":"invalid_request"}` |
| Request body exceeds the Axum body limit | `413` |
| Credential store or token signing failure | `500` with `{"error":"internal_error"}` |

## Implementation plan

1. **Share publisher authentication.** Extract the header and credential checks from `GET /v1/apps/current` into a reusable Axum request-parts extractor. Have the credential module return the ID from the same PEM record that matched the presented key. Pass the verified app ID and credential ID to the issuance handler. Keep the existing app check response and credential file format.
2. **Initialize the token service.** Add a `client_tokens` module beside `credentials` and `http`. Generate one 32-byte signing key with `getrandom` at gateway startup, fail startup if generation fails, and share the service through Axum state. Use the existing `jsonwebtoken` dependency with its `rust_crypto` feature. Keep the signing key in process memory. Restarting the gateway invalidates its previous tokens. [jsonwebtoken API](https://docs.rs/jsonwebtoken/latest/jsonwebtoken/)
3. **Register `POST /v1/client-tokens`.** Authenticate the publisher before processing the JSON body. Sign using HS256 and issue `app_id` and `credential_id` from the authenticated publisher, `sub` from `subject`, `aud` set to `realtime-engine:client`, and `iat` and `exp` as Unix seconds with `exp = iat + 300`. Return the token and TTL. Keep signing keys, bearer credentials, and token values out of logs. [JWT claims](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1)
4. **Provide verification for Feature 3.** Pin HS256, require the typed claims and exact audience, and reject the token at or after `exp` with zero leeway. After validating the signature and claims, look up the app's current PEM record through the credential module. Reject tokens from a rotated or removed credential. Return the verified app ID, subject, and expiry for connection authentication. Keep the verifier internal to Rust.

## Postman acceptance

1. Issue a credential using Feature 1.
2. Send `POST /v1/client-tokens` with the valid publisher headers and the example JSON body. Verify `201`, a non-empty token, and `expires_in` of `300`.
3. Repeat with no credential, a wrong credential, and an app ID that does not match. Each returns `401`.
4. Repeat with malformed JSON, a missing subject, and a whitespace-only subject. Each returns `400` with valid publisher credentials.
5. Rotate the app credential. Confirm issuance with the old publisher credential returns `401` and issuance with the new credential returns `201`.

## Unit tests

- Verify the signed app ID, subject, audience, credential ID, and 300-second lifetime. Reject tampering, the wrong signing algorithm or audience, and tokens at or past expiry.
- Simulate a server restart with a second token service using its own generated key. Confirm it rejects the first service's token. Rotate and remove a test credential record and confirm the verifier rejects tokens issued against that record. Confirm a fresh token from the rotated credential verifies.
- During implementation, run `cargo test` with the build output outside the repository. Perform the HTTP acceptance checks in Postman. Skip lint checks and keep `.pnpm-store` out of the workspace.

## Completion criteria

An authenticated publisher can mint a five-minute client token scoped to its app. Token verification is available to the next feature.
