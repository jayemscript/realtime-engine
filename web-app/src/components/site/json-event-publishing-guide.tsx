import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/site/code-block";

const curlRequest = `curl --include --request POST 'http://127.0.0.1:8080/v1/events' \\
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

const receivedEvent = `{
  "event": "order.updated",
  "data": {
    "order_id": "order-123",
    "status": "shipped"
  }
}`;

export function JsonEventPublishingGuide() {
  return (
    <article className="api-markdown mx-auto min-w-0 max-w-3xl">
      <Badge>Available</Badge>
      <h1>JSON event publishing</h1>
      <p>
        Send JSON from your trusted backend to connected Socket.IO clients for the same app. The
        gateway delivers it live; it does not save events or replay them after a client reconnects.
      </p>
      <p>
        Before starting, follow <Link href="/docs/bootstrap-and-credentials">Bootstrap &amp; credentials</Link>,{" "}
        <Link href="/docs/client-token-issuance">Client token issuance</Link>, and{" "}
        <Link href="/docs/authenticated-socket-io">Authenticated Socket.IO</Link>.
      </p>
      <p>
        To understand app publish limits and automatic Redis fallback, see{" "}
        <Link href="/docs/memory-management">Memory management and Redis</Link>.
      </p>

      <h2>Send and receive one event in Postman</h2>
      <p>You will use two separate Postman requests: one Socket.IO connection and one HTTP publish request.</p>

      <h3>1. Connect a Socket.IO client</h3>
      <ol>
        <li>Create a Postman request with <strong>New → Socket.IO</strong>.</li>
        <li>Set the URL to <code>ws://127.0.0.1:8080</code> and the handshake path to <code>/socket.io/</code>.</li>
        <li>Under <strong>Headers</strong>, add <code>Authorization</code> with value <code>Bearer &lt;client-token&gt;</code>.</li>
        <li>Select <strong>Connect</strong>. After it connects, open <strong>Events</strong>, add <code>realtime_event</code>, and switch <strong>Listen</strong> on.</li>
        <li>Leave this Socket.IO request open. Its right-side <strong>Response</strong> pane is where the published JSON will appear.</li>
      </ol>
      <p>
        The <strong>Listening to realtime_event</strong> row only confirms that Postman is listening.
        The actual event appears as a new row in the Response pane after the HTTP publish below.
      </p>

      <h3>2. Send a separate HTTP publish request</h3>
      <p>
        Create another Postman request using the <strong>HTTP</strong> request type. Set method to{" "}
        <strong>POST</strong> and URL to <code>http://127.0.0.1:8080/v1/events</code>.
      </p>
      <p>Add these request headers. The app credential is the trusted publisher credential and must stay on your backend.</p>
      <ul>
        <li><code>Content-Type</code>: <code>application/json</code></li>
        <li><code>x-app-id</code>: <code>example_app</code></li>
        <li><code>x-api-key</code>: <code>&lt;app-credential&gt;</code></li>
      </ul>
      <p>In <strong>Body → raw → JSON</strong>, paste this HTTP request body:</p>
      <CodeBlock language="Request body · HTTP Body → raw → JSON">{requestBody}</CodeBlock>
      <p>Or import the equivalent cURL command into Postman using <strong>Import → Raw text</strong>:</p>
      <CodeBlock language="cURL command">{curlRequest}</CodeBlock>
      <p>
        The required <code>event</code> is a label kept inside the JSON. Clients listen for the fixed
        Socket.IO event name <code>realtime_event</code>. The <code>data</code> value may be any JSON
        type: object, array, string, number, boolean, or <code>null</code>. Additional fields are preserved.
      </p>

      <h3>3. Read the two results</h3>
      <ol>
        <li>In the HTTP request tab, click <strong>Send</strong>. The response is <strong>202 Accepted</strong> with an empty body.</li>
        <li>Switch back to the still-connected Socket.IO request.</li>
        <li>In its right-side <strong>Response</strong> pane, find and expand the new incoming <code>realtime_event</code> row to see the JSON.</li>
      </ol>
      <p><strong>HTTP result:</strong> the publish request is accepted; no JSON is returned there.</p>
      <CodeBlock language="HTTP response · 202 Accepted · empty body" copyable={false}>{"(empty response body)"}</CodeBlock>
      <p><strong>Socket.IO result:</strong> this is the JSON envelope shown in the expanded incoming event row.</p>
      <CodeBlock language="Incoming realtime_event · Socket.IO output" copyable={false}>{receivedEvent}</CodeBlock>

      <h2>Quick troubleshooting</h2>
      <ul>
        <li><code>401 Unauthorized</code> — check that <code>x-app-id</code> and <code>x-api-key</code> are the matching current publisher credentials.</li>
        <li><code>404 Not Found</code> — check the URL and confirm the running gateway includes the <code>POST /v1/events</code> route.</li>
        <li><code>202 Accepted</code> but no incoming event — confirm a client for the same app is connected, <code>realtime_event</code> listening is on, and you checked the Socket.IO Response pane.</li>
      </ul>
      <p>
        A <code>202</code> means the gateway accepted the broadcast; it does not wait for a client
        acknowledgment. If no matching client is connected, nothing is delivered and there is no later replay.
      </p>
    </article>
  );
}
