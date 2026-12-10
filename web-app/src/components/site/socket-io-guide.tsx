import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/site/code-block";

const clientExample = `import { io } from "socket.io-client";

const socket = io("http://127.0.0.1:8080", {
  path: "/socket.io/",
  transports: ["websocket"],
  auth: { token: clientToken },
});

socket.on("ready", ({ app_id, subject }) => {
  console.log("Connected", { app_id, subject });
});

socket.on("connect_error", (error) => {
  console.error("Connection rejected", error.message);
});`;

export function SocketIoGuide() {
  return (
    <article className="api-markdown mx-auto min-w-0 max-w-3xl">
      <Badge>Available</Badge>
      <h1>Authenticated Socket.IO</h1>
      <p>
        Connect a client to the gateway over WebSocket with a short-lived client token. Each
        accepted connection receives a <code>ready</code> event with its verified app and subject.
      </p>

      <h2>Get a client token</h2>
      <p>
        Issue the token from your backend using the <Link href="/docs/client-token-issuance">client token guide</Link>.
        Keep the app credential on the backend. Give the client only its short-lived token.
      </p>

      <h2>Connect with Postman</h2>
      <ol>
        <li>In Postman, choose <strong>New</strong>, then <strong>Socket.IO</strong>.</li>
        <li>Enter <code>ws://127.0.0.1:8080</code> as the server URL.</li>
        <li>Open <strong>Settings</strong> and set the handshake path to <code>/socket.io/</code>.</li>
        <li>Open <strong>Headers</strong> and add <code>Authorization</code> with value <code>Bearer &lt;client-token&gt;</code>.</li>
        <li>Open <strong>Events</strong>, add <code>ready</code>, and enable listening before you connect.</li>
        <li>Select <strong>Connect</strong>. The gateway sends a <code>ready</code> event when it accepts the token. You do not need to send a message.</li>
      </ol>

      <h2>Connect from a JavaScript client</h2>
      <p>
        Install <code>socket.io-client</code> 4.x in your client app. Store the token in the
        client session and pass it through the Socket.IO <code>auth</code> payload.
      </p>
      <CodeBlock language="javascript">{clientExample}</CodeBlock>

      <h2>Authentication and token expiry</h2>
      <p>
        A missing, malformed, expired, modified, or superseded token is rejected during the
        namespace handshake. The socket does not receive <code>ready</code>. If the client reports
        <code> connect_error</code> with <code>unauthorized</code>, request a fresh token from your
        backend and reconnect. Active connections close when their five-minute token expires.
        Restarting the gateway invalidates existing tokens.
      </p>
      <p>
        This gateway supports WebSocket and HTTP polling. See the <Link href="/docs/http-polling-fallback">WebSocket and polling guide</Link> to configure client fallback and test each transport.
      </p>

      <h2>Receive published events</h2>
      <p>
        Once connected, this socket can receive events published by your backend. Follow the
        <Link href="/docs/json-event-publishing"> JSON event publishing guide</Link> to send a test event and see it arrive in Postman.
      </p>
    </article>
  );
}
