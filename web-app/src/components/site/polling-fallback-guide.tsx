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

Expected packet prefix: 40`;
const publishRequest = `POST http://127.0.0.1:8080/v1/events
x-app-id: example_app
x-api-key: <app-credential>
Content-Type: application/json

{"event":"order.updated","data":{"order_id":"order-123","status":"shipped"}}`;
const pingPong = `GET /socket.io/?EIO=4&transport=polling&sid=<engine-sid>
Response packet: 2

POST /socket.io/?EIO=4&transport=polling&sid=<engine-sid>
Content-Type: text/plain
Body: 3`;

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
        Create ordinary HTTP requests for the steps below. Keep the same Engine.IO <code>sid</code>
        for every request in this session. It is returned by the initial handshake and is separate
        from the Socket.IO namespace ID.
      </p>
      <h3>1. Start a polling session</h3>
      <p>Send this GET request. In the response, copy the value of <code>sid</code>.</p>
      <CodeBlock language="HTTP GET">{handshake}</CodeBlock>
      <p>The response starts with packet <code>0</code>, followed by the open details.</p>
      <CodeBlock language="Example response">{openingPacket}</CodeBlock>

      <h3>2. Authenticate the Socket.IO namespace</h3>
      <p>
        Create a POST request using the copied <code>sid</code>. Set the header to
        <code> Content-Type: text/plain</code>. Choose <strong>Body → raw → Text</strong> and enter
        the packet shown below.
      </p>
      <CodeBlock language="HTTP POST · Body → raw → Text">{namespaceRequest}</CodeBlock>
      <p>The POST should return <code>200</code> with <code>ok</code>. Then send this GET with the same sid.</p>
      <CodeBlock language="HTTP GET">{namespaceResponse}</CodeBlock>
      <p>
        A valid token produces a namespace acknowledgment beginning with <code>40</code>. An
        invalid token produces a connect error beginning with <code>44</code> and a message of
        <code> unauthorized</code>.
      </p>

      <h3>3. Publish and read an event</h3>
      <p>
        Publish using the <Link href="/docs/json-event-publishing">event publishing HTTP request</Link>.
        The publisher receives an empty <code>202 Accepted</code>. Poll again with GET and the same
        Engine.IO sid. The response includes packet <code>42</code> containing
        <code> realtime_event</code> and the original JSON envelope, including
        <code> order.updated</code>.
      </p>
      <CodeBlock language="Publishing request reference">{publishRequest}</CodeBlock>
      <p>Engine.IO joins multiple packets in one polling response with the record separator character.</p>

      <h3>4. Keep the polling session alive</h3>
      <p>
        When a polling GET returns ping packet <code>2</code>, POST pong packet <code>3</code> to
        the same URL and sid. The defaults are a ping every 15 seconds and a 30 second pong timeout.
      </p>
      <CodeBlock language="Ping and pong">{pingPong}</CodeBlock>
      <p>
        The gateway reads <code>GATEWAY_HEARTBEAT_INTERVAL_SECS</code> and
        <code> GATEWAY_CLIENT_TIMEOUT_SECS</code>. Expired sessions reject further requests using
        that sid. Events published while disconnected are not replayed.
      </p>
    </article>
  );
}
