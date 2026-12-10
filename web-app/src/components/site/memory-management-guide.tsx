import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/site/code-block";

const redisEnvironment = `REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=`;

const publishRequest = `curl --include --request POST 'http://127.0.0.1:8080/v1/events' \\
  --header 'Content-Type: application/json' \\
  --header 'x-app-id: example_app' \\
  --header 'x-api-key: <app-credential>' \\
  --data '{"event":"order.updated","data":{"order_id":"order-123","status":"shipped"}}'`;

const requestBody = `{
  "event": "order.updated",
  "data": {
    "order_id": "order-123",
    "status": "shipped"
  }
}`;

export function MemoryManagementGuide() {
  return (
    <article className="api-markdown mx-auto min-w-0 max-w-3xl">
      <Badge>Available</Badge>
      <h1>Memory management and Redis</h1>
      <p>
        The gateway keeps connected clients and live event delivery in its own process memory.
        Redis is used only to share publish-rate counters between gateway instances. If Redis is
        unavailable, publishing continues with in-memory counters and the gateway checks for Redis
        recovery automatically.
      </p>

      <h2>Redis is discovered automatically</h2>
      <p>
        These optional settings belong in the gateway&apos;s <code>.env</code> file in the
        repository root. <code>REDIS_URL</code> tells the gateway where to check; setting a URL
        does not mean Redis is actually running. When the value is missing or empty, the gateway
        checks the default local address shown here.
      </p>
      <CodeBlock language="Gateway .env">{redisEnvironment}</CodeBlock>
      <ul>
        <li><code>REDIS_URL</code> — Redis address to check. Default: <code>redis://localhost:6379</code>.</li>
        <li><code>REDIS_PASSWORD</code> — optional password. A nonempty value overrides a password in the URL.</li>
      </ul>
      <p>
        The gateway starts immediately with memory counters. It probes Redis in the background
        every five seconds and switches to Redis only after a real authenticated counter operation
        succeeds. Redis operations have a 100 ms deadline. If one fails, that publish uses memory
        and the gateway stays on memory until a background probe succeeds. Recovery switches new
        counter operations back to Redis; connected sockets remain connected throughout.
      </p>
      <p>Look in the gateway&apos;s terminal for these messages when the active counter backend changes:</p>
      <ul>
        <li><code>rate-limit backend is memory; probing redis in background</code> — the gateway has started with its safe in-process fallback and is checking Redis.</li>
        <li><code>rate-limit backend switched to redis</code> — a Redis probe succeeded.</li>
        <li><code>rate-limit backend switched to memory</code> — a Redis command failed and the gateway fell back.</li>
      </ul>
      <p>
        The gateway does not log the Redis URL or password. During an outage, each gateway process
        has its own memory-based quota. Counts from that period are not merged into Redis after recovery.
      </p>

      <h2>Publish rate limit</h2>
      <p>
        Each app can make 600 authenticated publish attempts per 60-second window by default.
        Redis shares this counter across gateway processes while it is healthy. In memory mode,
        each process tracks its own counter. The limit is per app, so one app reaching its limit
        does not use another app&apos;s allowance.
      </p>
      <p>
        For local testing, set a smaller positive <code>GATEWAY_PUBLISH_RATE_LIMIT</code> in the
        gateway&apos;s <code>.env</code>, such as <code>2</code>, then restart the gateway. The
        60-second window is fixed. The gateway checks the limit after publisher authentication
        and before reading the body, so authenticated malformed or oversized requests count too.
      </p>
      <CodeBlock language="Gateway .env · local test override">GATEWAY_PUBLISH_RATE_LIMIT=2</CodeBlock>
      <p>
        With that setting, send the same authenticated publish request three times within one
        60-second window. The first two are accepted; the third returns <code>429</code> and a
        <code>Retry-After</code> header. Wait until the window resets before trying again.
      </p>
      <p>Use a separate Postman HTTP request with these headers and body (or run the cURL command):</p>
      <CodeBlock language="cURL command">{publishRequest}</CodeBlock>
      <p>For Postman, use <strong>POST</strong> at <code>http://127.0.0.1:8080/v1/events</code>, add the headers shown above, then paste this in <strong>Body → raw → JSON</strong>:</p>
      <CodeBlock language="HTTP request body · Body → raw → JSON">{requestBody}</CodeBlock>
      <p>When the quota is exceeded, the HTTP response is:</p>
      <CodeBlock language="HTTP response · 429 Too Many Requests · output" copyable={false}>{`HTTP/1.1 429 Too Many Requests
Retry-After: <seconds-until-window-resets>
Content-Type: application/json

{"error":"rate_limited"}`}</CodeBlock>
      <p>
        <code>Retry-After</code> tells you how many whole seconds to wait before retrying. An
        accepted publish returns <code>202 Accepted</code> with an empty response body. If a client
        for the same app is connected and listening for <code>realtime_event</code>, it receives
        the event separately. See <Link href="/docs/json-event-publishing">JSON event publishing</Link>.
      </p>

      <h2>Try Redis fallback in Postman</h2>
      <ol>
        <li>Start the gateway and connect a Socket.IO request for <code>example_app</code>. Leave it connected and listening for <code>realtime_event</code>.</li>
        <li>Open a separate HTTP request tab and send the publish request above. An accepted request returns <code>202</code> and its event appears in the Socket.IO request&apos;s <strong>Response</strong> pane.</li>
        <li>Stop Redis while leaving both the gateway and Socket.IO request running. Send another publish request. The gateway should continue using memory counters, and the connected socket should still receive its event.</li>
        <li>Start Redis again. The gateway keeps probing and returns to shared Redis counters after a probe succeeds. Send one more publish request to confirm publishing and delivery continue.</li>
      </ol>
      <p>
        Check the gateway terminal for the backend switch messages above. A Redis outage does not
        stop event delivery, but counters in memory are local to each gateway process until Redis
        becomes available again.
      </p>

      <h2>Connection limits and cleanup</h2>
      <p>
        These starting limits apply to authenticated sockets on each gateway process: 10,000 total
        and 2,500 per app. Set positive local overrides with <code>GATEWAY_MAX_CONNECTIONS</code>
        and <code>GATEWAY_MAX_CONNECTIONS_PER_APP</code>. A full limit rejects a new connection with
        <code>connection_limit_reached</code>. Disconnects and token expiry release the slots.
      </p>
      <p>
        The gateway keeps sockets, polling sessions, app rooms, and outbound queues in process
        memory. Events are not stored or replayed. Redis shares publish counters only; it does not
        deliver events between gateway instances. Each instance sends events only to its own
        connected clients. The connection figures are configurable starting limits, not a tested
        capacity guarantee.
      </p>
      <p>
        Get started with <Link href="/docs/bootstrap-and-credentials">Bootstrap &amp; credentials</Link>,
        then follow the <Link href="/docs/json-event-publishing">event publishing walkthrough</Link>.
      </p>
    </article>
  );
}
