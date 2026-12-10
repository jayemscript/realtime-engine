import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/site/code-block";

const clientExample = `import { io } from "socket.io-client";

const socket = io("http://127.0.0.1:8080", {
  path: "/socket.io/",
  transports: ["websocket", "polling"],
  tryAllTransports: true,
  auth: { token: clientToken },
});

socket.on("connect", () => {
  console.log("Connected using", socket.io.engine.transport.name);
});

socket.on("ready", ({ app_id, subject }) => {
  console.log("Authenticated", { app_id, subject });
});

socket.on("realtime_event", (envelope) => {
  console.log("Published event", envelope);
});`;

const handshake = `GET http://127.0.0.1:8080/socket.io/?EIO=4&transport=polling`;
const openingPacket = `0{"sid":"<engine-sid>","upgrades":["websocket"],"pingInterval":15000,"pingTimeout":30000,"maxPayload":1000000}`;
const namespaceRequest = `POST http://127.0.0.1:8080/socket.io/?EIO=4&transport=polling&sid=<engine-sid>
Content-Type: text/plain

40{"token":"<client-token>"}`;
const namespaceResponse = `GET http://127.0.0.1:8080/socket.io/?EIO=4&transport=polling&sid=<engine-sid>
`;
const publishRequest = `POST http://127.0.0.1:8080/v1/events
x-app-id: example_app
x-api-key: <app-credential>
Content-Type: application/json

{"event":"order.updated","data":{"order_id":"order-123","status":"shipped"}}`;
const pingRequest = `GET http://127.0.0.1:8080/socket.io/?EIO=4&transport=polling&sid=<engine-sid>`;
const pongRequest = `POST http://127.0.0.1:8080/socket.io/?EIO=4&transport=polling&sid=<engine-sid>
Content-Type: text/plain

3`;

export function PollingFallbackGuide() {
  return (
    <article className="api-markdown mx-auto min-w-0 max-w-3xl">
      <Badge>Available</Badge>
      <h1>WebSocket and HTTP polling</h1>
      <p>
        The gateway accepts Socket.IO connections over WebSocket and HTTP polling. A Socket.IO
        client can try WebSocket first and then use polling if the WebSocket connection fails.
        Both transports authenticate with the same short-lived client token and receive the same
        events.
      </p>

      <h2>Use the fallback in a JavaScript client</h2>
      <p>
        Use <code>socket.io-client</code> 4.8 or later. Get <code>clientToken</code> from your
        backend as described in the <Link href="/docs/client-token-issuance">client token guide</Link>.
      </p>
      <CodeBlock language="javascript">{clientExample}</CodeBlock>
      <p>
        The browser console prints <code>websocket</code> or <code>polling</code> after connection.
        Browser pages served from another origin need a same-origin proxy or a deployment CORS
        configuration that allows that origin.
      </p>

      <h2>Test WebSocket in Postman</h2>
      <p>
        Postman&apos;s Socket.IO request uses WebSocket. Follow the <Link href="/docs/authenticated-socket-io">Socket.IO connection guide</Link>
        to connect, then the <Link href="/docs/json-event-publishing">event publishing guide</Link>
        to publish and view an incoming event.
      </p>

      <h2>Test polling with HTTP requests in Postman</h2>
      <p>
        These are ordinary HTTP requests, not Postman Socket.IO requests. Copy the Engine.IO{" "}
        <code>sid</code> from the first response and reuse it in each later polling URL. It belongs
        to this polling session and is different from the Socket.IO namespace ID.
      </p>
      <h3>1. Start a polling session</h3>
      <p>Send this GET request. In the response, copy the value of <code>sid</code>.</p>
      <CodeBlock language="Request · HTTP GET">{handshake}</CodeBlock>
      <p>The response starts with packet <code>0</code>. Copy its <code>sid</code> value for the next request.</p>
      <CodeBlock language="Response output · opening packet" copyable={false}>{openingPacket}</CodeBlock>

      <h3>2. Authenticate the Socket.IO namespace</h3>
      <p>
        Create an HTTP <strong>POST</strong> with the copied sid in its URL and header{" "}
        <code>Content-Type: text/plain</code>. In Postman choose <strong>Body → raw → Text</strong>.
        Paste only the packet <code>40&#123;&quot;token&quot;:&quot;&lt;client-token&gt;&quot;&#125;</code> as the body.
      </p>
      <CodeBlock language="POST request details · body is raw Text">{namespaceRequest}</CodeBlock>
      <p>
        The POST response is HTTP <code>200</code> with <code>ok</code>. Next send the polling GET
        below with the same sid. Its response is output from the server, not text to paste.
      </p>
      <CodeBlock language="Next GET request">{namespaceResponse}</CodeBlock>
      <p>
        A valid token produces a namespace acknowledgment packet beginning with <code>40</code>.
        The server then sends the <code>ready</code> event. An invalid token produces a connect
        error packet beginning with <code>44</code> and message <code>unauthorized</code>.
      </p>
      <CodeBlock language="Server output · namespace acknowledgment / error" copyable={false}>{`40{"sid":"<socket-id>"}
44{"message":"unauthorized"}`}</CodeBlock>
      <CodeBlock language="Server output · ready event" copyable={false}>{`42["ready",{"app_id":"example_app","subject":"postman-user"}]`}</CodeBlock>

      <h3>3. Publish and read an event</h3>
      <p>
        Publish with the HTTP request described in the <Link href="/docs/json-event-publishing">event publishing guide</Link>.
        The publisher gets an empty <code>202 Accepted</code> response. Then send a GET using the
        same Engine.IO sid. That GET response contains the incoming Socket.IO packet <code>42</code>,
        the event name <code>realtime_event</code>, and the original envelope (including <code>order.updated</code>).
      </p>
      <CodeBlock language="Publishing request reference">{publishRequest}</CodeBlock>
      <p>That GET response is where you read the received event JSON. The publisher&apos;s HTTP response stays empty.</p>

      <h3>Session troubleshooting: keep polling alive</h3>
      <p>
        Keep sending GET requests with the same sid to receive packets. If the server sends ping
        packet <code>2</code>, reply with pong packet <code>3</code> in a POST request using that
        same sid. The gateway pings every 15 seconds by default and waits up to 30 seconds for pong.
      </p>
      <CodeBlock language="Polling GET request">{pingRequest}</CodeBlock>
      <p>The ping below is a server response. Do not paste it into a request body.</p>
      <CodeBlock language="Server output · ping packet" copyable={false}>{"2"}</CodeBlock>
      <p>To reply, create a POST request to the same polling URL, set <code>Content-Type: text/plain</code>, and put only <code>3</code> in <strong>Body → raw → Text</strong>:</p>
      <CodeBlock language="Pong request · body is raw Text">{pongRequest}</CodeBlock>
      <p>
        The gateway reads <code>GATEWAY_HEARTBEAT_INTERVAL_SECS</code> and
        <code> GATEWAY_CLIENT_TIMEOUT_SECS</code>. Expired sessions reject further requests using
        that sid. Events published while disconnected are not replayed.
      </p>
    </article>
  );
}
