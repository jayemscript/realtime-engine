# Feature 4: Publish JSON events

## Prerequisite

Features 1–3 are complete. Authenticated clients can connect to Socket.IO and identify their app.

## Goal

Allow trusted publishers to send arbitrary JSON through the gateway to currently connected clients of the same app.

## HTTP interface

### `POST /v1/events`

Require `X-Realtime-App-Id` and `Authorization: Bearer <credential>` publisher headers. Accept a JSON object with a non-empty event name and a `data` property:

```json
{"event":"order.updated","data":{"order_id":"ord_123","status":"paid"}}
```

`data` may be any JSON value, including an object, array, string, number, boolean, or explicit `null`. Emit one Socket.IO event named `realtime_event` to each currently connected client in the authenticated app. Its single argument is the original envelope, preserving the event name and data value.

Return `202 Accepted` for a valid publication, including when no clients are connected. Return `400` for invalid JSON or an invalid envelope, `401` for invalid publisher credentials, and `413` when the request body exceeds 65,536 bytes. Do not persist events or replay them to future connections.

## Postman acceptance

1. Connect two Postman Socket.IO requests with tokens for `example_app` and one with a token for `another_app`.
2. From an HTTP request, publish the example event with `example_app` publisher credentials. Confirm both matching sockets receive one `realtime_event` containing the same envelope and the other app receives nothing.
3. Publish separate test envelopes whose `data` values are a nested object, an array, a string, a number, `true`, and `null`. Confirm each value arrives unchanged.
4. Publish with no connected clients. Confirm the HTTP response is still `202`.
5. Test malformed JSON, a missing event, missing data, and a body larger than 65,536 bytes. Confirm `400` for invalid envelopes and `413` for the oversized body.
6. Disconnect a client, publish an event, then reconnect it. Confirm the disconnected client does not receive the event after reconnecting.

## Completion criteria

Only currently connected clients belonging to the authenticated app receive the published JSON. The gateway does not store or replay events and does not call application services.
