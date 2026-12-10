# Feature 6: Memory management and optional Redis

## Status

Design only. This document defines the next implementation milestone. The gateway currently keeps
Socket.IO sessions, app rooms, and outbound connection queues in process memory. This feature adds
connection limits, timely cleanup, and optional shared counters for event publishing.

## Goals

- Keep live socket and polling session state in the gateway process.
- Limit authenticated connections and per-app event publishing.
- Use Redis for shared publish counters when it is healthy, with an in-memory fallback.
- Keep event delivery live and app-scoped. Do not store or replay events.

## Configuration

Use these gateway settings to tell the service where Redis should be checked:

```dotenv
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=
```

- `REDIS_URL` is the Redis address to discover. Its presence does not mean Redis is running or
  reachable. Default the address to `redis://localhost:6379` when the setting is missing or empty.
- Start the gateway using in-memory counters immediately. Probe the configured Redis address in
  the background and switch to Redis only after a connection and authenticated counter operation
  succeed. Do not block gateway startup while Redis is unavailable.
- Continue checking Redis while memory counters are active. When Redis becomes reachable, switch
  new counter operations to Redis automatically. When a Redis operation fails, use memory
  immediately and keep probing until Redis recovers.
- A nonempty `REDIS_PASSWORD` overrides a password embedded in the URL. Keep passwords and full
  connection URLs out of logs.
- Give each Redis counter operation a 100 ms deadline. On failure, use memory counters immediately
  and retry the Redis probe every 5 seconds. Log changes between memory and Redis without logging
  passwords or full connection URLs.
- Redis recovery does not disconnect sockets. Counters accumulated in memory during an outage are
  not merged into Redis when it recovers. Each gateway process enforces its own in-memory quota
  while Redis is unavailable.

## In-process connection limits

Keep WebSocket connections, Engine.IO polling sessions, app rooms, and outbound queues in process
memory. Use these starting limits:

| Limit | Initial value | Behavior |
| --- | ---: | --- |
| Authenticated sockets per gateway process | 10,000 | Reject further authenticated namespace connections. |
| Authenticated sockets per app | 2,500 | Reject connections for that app after its quota is reached. |
| Socket.IO join timeout | 5 seconds | Close sessions that do not successfully join a namespace. |
| Outbound queue per socket | 64 packets | Skip delivery to an overflowing socket and continue serving other recipients. |

Check the process and app limits together after client-token verification and before joining the
app room. Reject a full connection with a Socket.IO `connect_error` whose message is
`connection_limit_reached`.

Track only authenticated namespace sockets against the two connection caps. Release each acquired
slot on normal disconnect, token-expiry disconnect, or failed setup. Register disconnect cleanup
before emitting `ready`, so a client that disconnects during setup cannot leave a stale slot.
Engine.IO sessions that never authenticate are handled by the namespace join timeout and the
existing transport cleanup.

The 10,000 process limit is a starting configuration value, not a capacity claim. Validate it with
load tests on the target deployment size before describing it as supported capacity.

## App-scoped publish rate limit

Limit `POST /v1/events` to 600 publish attempts per app per 60-second fixed window.

1. Authenticate the publisher using `x-app-id` and `x-api-key`.
2. Increment that app's counter before reading or parsing the request body.
3. Use the same fixed-window behavior in Redis and memory. Expire each counter when its window
   ends.
4. Return `429 Too Many Requests` with `{"error":"rate_limited"}` when the limit is exceeded and
   include a `Retry-After` header for the remaining window.
5. Continue the existing body validation and app-scoped broadcast for requests within the limit.

Redis increments and counter expiry must be one atomic operation. Use a Lua script or an equivalent
atomic Redis primitive so concurrent requests cannot create a counter without its expiry.

When Redis fails, switch immediately to per-process memory counters. During that period each
gateway instance has its own allowance, so the effective deployment-wide quota may be higher than
600. When Redis becomes healthy, resume shared Redis counters without merging local counts.

## Redis scope and multi-instance behavior

Redis in this milestone stores only expiring publish counters. It does not store events, sockets,
polling sessions, app rooms, or client tokens. A publish on one gateway therefore reaches only
clients connected to that gateway, even when multiple gateways share rate-limit counters.

Cross-instance event delivery is a separate feature. It would require a shared Socket.IO adapter,
shared or verifiable token-signing state, and session affinity for polling requests so each
Engine.IO session continues to reach the process that created it. Sharing rate-limit counters alone
does not make the gateway horizontally distributed.

## Acceptance criteria

### Publish limits

- Use low configurable test limits to verify one app can receive `429` while another app continues
  to publish.
- Verify allowed publishes still reach only connected clients belonging to the matching app.
- Verify the counter resets at the fixed-window boundary in both Redis and memory modes.
- Verify authentication failures do not consume a publish counter and authenticated attempts are
  counted before body parsing, including malformed and oversized bodies.
- Verify `429` includes the expected JSON error and a `Retry-After` value.

### Redis fallback

- Start with Redis unavailable and verify the gateway serves using memory counters.
- Start Redis and verify the gateway switches to shared counters after a successful authenticated
  counter operation.
- Stop Redis under publish traffic and verify requests continue using memory counters without
  disconnecting existing sockets.
- Restore Redis and verify shared counters resume without an error storm or credential logging.
- Verify missing and empty `REDIS_URL` values still check the default local Redis address.
- Verify a configured URL is treated as a discovery target, not proof that Redis is running.

### Connection cleanup and load

- Exercise WebSocket and polling connections at the app and process caps. Confirm excess clients
  receive `connection_limit_reached`.
- Confirm slots return after explicit disconnect, token expiry, and failed connection setup.
- Confirm unauthenticated Engine.IO sessions are cleaned up by the namespace and transport timeouts.
- Fill a slow client's outbound queue and verify that recipient misses delivery while other app
  recipients continue receiving events.
- Load test several thousand clients across multiple apps, including reconnect bursts. Record peak
  memory, delivery latency, and skipped packets before treating 10,000 connections per process as
  supported capacity.

## Design references

- [Socketioxide server builder options](https://docs.rs/socketioxide/latest/socketioxide/struct.SocketIoBuilder.html)
- [Redis Rust client and async connection manager](https://redis.io/docs/latest/develop/clients/rust/connect/)
- [Redis `INCR` rate-limit counter pattern](https://redis.io/docs/latest/commands/incr/#pattern-rate-limiter)
- [Socket.IO deployment across multiple servers](https://socket.io/docs/v4/using-multiple-nodes/)
