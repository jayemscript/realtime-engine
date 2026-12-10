import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/site/code-block";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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

export function JsonEventPublishingGuide() {
  return (
    <article className="api-markdown mx-auto min-w-0 max-w-3xl">
      <Badge>Available</Badge>
      <h1>JSON event publishing</h1>
      <p>
        Send an HTTP request from your trusted backend. The gateway immediately forwards its JSON
        to connected Socket.IO clients belonging to the same app. It does not save events or
        replay them later.
      </p>
      <p>
        First follow <Link href="/docs/bootstrap-and-credentials">Bootstrap &amp; credentials</Link>
        {" "}and <Link href="/docs/client-token-issuance">Client token issuance</Link>, then connect
        a client using <Link href="/docs/authenticated-socket-io">Authenticated Socket.IO</Link>.
      </p>

      <h2>Two Postman requests</h2>
      <p>
        Keep a Socket.IO request open to receive the event. Use a separate HTTP request to publish
        it. The HTTP response confirms acceptance; the JSON arrives in the Socket.IO request.
      </p>

      <Tabs defaultValue="receive" className="my-6 min-w-0">
        <TabsList aria-label="Postman steps">
          <TabsTrigger value="receive">1. Receive in Socket.IO</TabsTrigger>
          <TabsTrigger value="publish">2. Publish with HTTP</TabsTrigger>
        </TabsList>

        <TabsContent value="receive" className="space-y-4">
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6">
            <li>In Postman, choose <strong>New → Socket.IO</strong>.</li>
            <li>Set the URL to <code>ws://127.0.0.1:8080</code> and the handshake path to <code>/socket.io/</code>.</li>
            <li>In <strong>Headers</strong>, add <code>Authorization</code>: <code>Bearer &lt;client-token&gt;</code>.</li>
            <li>Select <strong>Connect</strong> and wait for Postman to show Connected.</li>
            <li>Open <strong>Events</strong>, add <code>realtime_event</code>, and turn on <strong>Listen</strong>.</li>
            <li>Leave this Socket.IO request connected while you publish in the next tab.</li>
          </ol>
          <p className="text-sm leading-6">
            <strong>Where the JSON appears:</strong> after you send the HTTP request, look in the
            Socket.IO request&apos;s right-hand <strong>Response</strong> pane for a new incoming
            <code> realtime_event</code> row. Expand that row to inspect the JSON. The separate
            <strong> Listening to realtime_event</strong> row only means the listener is enabled.
          </p>
        </TabsContent>

        <TabsContent value="publish" className="space-y-4">
          <p className="text-sm leading-6">
            In another Postman tab, create an <strong>HTTP</strong> request. Set method to
            <strong> POST</strong> and URL to <code>http://127.0.0.1:8080/v1/events</code>.
          </p>
          <p className="text-sm leading-6">
            Add these headers. The app credential is for your trusted publisher/backend; do not
            put it in a client app.
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-6">
            <li><code>Content-Type</code>: <code>application/json</code></li>
            <li><code>x-app-id</code>: <code>example_app</code></li>
            <li><code>x-api-key</code>: <code>&lt;app-credential&gt;</code></li>
          </ul>
          <p className="text-sm leading-6">
            In <strong>Body → raw → JSON</strong>, paste this request body. This is the JSON you
            send to the HTTP endpoint.
          </p>
          <CodeBlock language="HTTP request body · Body → raw → JSON">{requestBody}</CodeBlock>
          <p className="text-sm leading-6">Or import this same request into Postman from cURL:</p>
          <CodeBlock language="cURL">{curlRequest}</CodeBlock>
          <p className="text-sm leading-6">
            The <code>event</code> field identifies the application event inside the received
            envelope. Clients listen for the gateway event <code>realtime_event</code>.
            <code> data</code> can be any JSON value: object, array, string, number, boolean, or <code>null</code>. The
            gateway also preserves extra fields you include in the request object.
          </p>
        </TabsContent>
      </Tabs>

      <h2>See the result</h2>
      <ol className="list-decimal space-y-2 pl-5 text-sm leading-6">
        <li>In the HTTP request tab, select <strong>Send</strong>. Expect <code>202 Accepted</code> with an empty response body.</li>
        <li>Switch back to the connected Socket.IO tab. Look in the right-hand <strong>Response</strong> pane for the new incoming <code>realtime_event</code> row.</li>
        <li>Expand the incoming row to see the delivered request JSON, including <code>event</code> and <code>data</code>.</li>
      </ol>
      <p>
        No JSON is expected in the HTTP response. A <code>202</code> means the gateway accepted
        the broadcast; it does not wait for client acknowledgments. If no matching client is
        connected, the request still returns <code>202</code> and nobody receives the event.
      </p>

      <h2>Errors and delivery</h2>
      <ul className="list-disc space-y-2 pl-5 text-sm leading-6">
        <li><code>400</code> <code>{`{"error":"invalid_request"}`}</code> — malformed JSON, blank or missing event name, or missing data.</li>
        <li><code>401</code> <code>{`{"error":"unauthorized"}`}</code> — the app ID and credential do not match.</li>
        <li><code>413</code> <code>{`{"error":"payload_too_large"}`}</code> — request body exceeds 65,536 bytes.</li>
        <li><code>500</code> <code>{`{"error":"internal_error"}`}</code> — the gateway could not verify the credential or deliver through its adapter.</li>
      </ul>
      <p>
        Delivery is live and app-scoped. Only sockets authenticated for <code>example_app</code>
        receive this example. Disconnected clients do not receive missed events after reconnecting.
      </p>
    </article>
  );
}
