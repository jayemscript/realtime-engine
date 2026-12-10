# Feature 3: Authenticated Socket.IO connections

## Prerequisite

Feature 2 is complete and client JWTs can be issued and verified.

## Goal

Accept authenticated clients using Socket.IO over WebSocket. The same `/socket.io/` endpoint will gain HTTP polling transport in Feature 5.

## Connection behavior

Serve the Socket.IO endpoint at `/socket.io/` and support the Socket.IO protocol version used by current Postman Socket.IO requests. For this feature, enable WebSocket transport.

Authenticate a client token from either the Socket.IO namespace auth payload (`auth.token`) or an `Authorization: Bearer <client-token>` handshake header. Postman acceptance uses the handshake header. Validate signature, audience, expiration, app scope, and issuing credential ID using Feature 2's rules.

After successful namespace authentication, emit a `ready` event with the authenticated app ID and subject:

```json
{"app_id":"example_app","subject":"postman-user"}
```

Reject missing, malformed, expired, tampered, wrong-audience, or superseded tokens with a Socket.IO connection error. Do not treat a successful Engine.IO WebSocket upgrade alone as successful authentication. Keep connection state in memory and disconnect the socket when its token expires.

## Postman acceptance

1. Use Feature 2 to issue a client token.
2. Create a Postman Socket.IO request for `ws://127.0.0.1:8080`, set the handshake path to `/socket.io/`, add `Authorization: Bearer <client-token>`, and connect. Confirm the namespace connects and the `ready` event contains the expected app ID and subject.
3. Try without a token, with a modified token, and with an expired token. Confirm each connection is rejected and no `ready` event arrives.
4. Rotate the app credential using Feature 1, then try the previously issued token. Confirm it is rejected.
5. For expiry behavior, use a short-lived test token in a controlled test or wait for the token's five-minute lifetime and confirm the connected socket closes.

## Completion criteria

Valid clients connect and receive `ready`. Invalid and expired tokens cannot join the namespace. Connections remain process-local and are removed on disconnect or token expiry.
