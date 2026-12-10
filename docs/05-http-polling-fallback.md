# Feature 5: Socket.IO HTTP polling transport

## Prerequisite

Features 1–4 are complete, including authenticated Socket.IO connections and publisher event delivery.

## Goal

Enable Socket.IO's Engine.IO HTTP long-polling transport on the existing `/socket.io/` endpoint as a fallback when a client's WebSocket transport cannot connect.

## Transport behavior

Support both WebSocket and Engine.IO polling for Socket.IO protocol v5 / Engine.IO v4. Socket.IO handles the transport fallback on the client. Document this client configuration:

```js
io("http://127.0.0.1:8080", {
  path: "/socket.io/",
  transports: ["websocket", "polling"],
  tryAllTransports: true,
  auth: { token: clientToken }
});
```

For Postman, verify each transport separately. Postman's Socket.IO request supports WebSocket transport but does not support Socket.IO long-polling, so use ordinary HTTP requests to exercise polling.

Polling sessions must retain their Engine.IO session ID between requests and share the same authentication and app isolation rules as WebSocket connections. Require polling CORS/origin handling to match the gateway's configured policy. Clean up abandoned sessions using the gateway's transport timeout.

## Postman polling acceptance

Use Postman HTTP requests against `http://127.0.0.1:8080/socket.io/` and maintain the Engine.IO `sid` returned by the polling handshake. The Engine.IO `sid` is distinct from the Socket.IO namespace socket ID.

1. Send `GET /socket.io/?EIO=4&transport=polling`. Confirm `200` and an Engine.IO open packet beginning with `0`, containing a `sid`, advertised upgrades, and ping timing values.
2. Send `POST /socket.io/?EIO=4&transport=polling&sid=<engine-sid>` with `Content-Type: text/plain` and body `40{"token":"<client-token>"}`. Confirm `200` with `ok`.
3. Send another GET with the same Engine.IO `sid`. Confirm the Socket.IO namespace connection acknowledgment begins with `40`.
4. Repeat the handshake and namespace connection with an invalid token. Confirm the polling POST is accepted at the Engine.IO layer and the subsequent GET returns a Socket.IO connect error packet beginning with `44`.
5. With a valid authenticated polling session, publish an event through Feature 4. Poll with GET and confirm the response contains a `42` event packet for `realtime_event` with the expected envelope. If multiple Engine.IO packets are combined, handle the record separator between packets.
6. When a GET returns an Engine.IO ping packet `2`, POST the matching pong packet `3` to the same session ID. Verify the session remains active. Let a session expire and confirm further use of its ID is rejected.
7. Verify WebSocket still works with a Postman Socket.IO request and receives the same `ready` and `realtime_event` behavior.

## Completion criteria

Socket.IO clients can use WebSocket and polling with equivalent authentication and event delivery. A Socket.IO client configured with both transports retries according to its client options. Postman verifies WebSocket in its Socket.IO request and polling through HTTP requests.
