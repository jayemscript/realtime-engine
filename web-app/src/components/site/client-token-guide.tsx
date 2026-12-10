import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ApiRequestExample } from "@/components/site/api-request-example";
import { CodeBlock } from "@/components/site/code-block";

const tokenRequest = `curl --request POST 'http://127.0.0.1:8080/v1/client-tokens' \\
  --header 'Content-Type: application/json' \\
  --header 'x-app-id: example_app' \\
  --header 'x-api-key: <app-credential>' \\
  --data '{"subject":"postman-user"}'`;

const successResponse = `HTTP/1.1 201 Created
Cache-Control: no-store
Content-Type: application/json

{"token":"<signed-jwt>","expires_in":300}`;

const errorResponses = `400 Bad Request
{"error":"invalid_request"}

401 Unauthorized
{"error":"unauthorized"}

413 Payload Too Large
{"error":"payload_too_large"}

500 Internal Server Error
{"error":"internal_error"}`;

export function ClientTokenGuide() {
  return (
    <article className="api-markdown mx-auto min-w-0 max-w-3xl">
      <Badge>Available</Badge>
      <h1>Client token issuance</h1>
      <p>
        An authenticated backend can exchange its app credential for a short-lived client token.
        Use the token when connecting a client in the planned Socket.IO feature.
      </p>

      <h2>Prerequisite</h2>
      <p>
        Start the gateway and issue an app credential by following the{" "}
        <Link href="/docs/bootstrap-and-credentials">Bootstrap &amp; credentials guide</Link>.
        Keep the app credential on your backend. Do not send it to browsers or mobile clients.
      </p>

      <h2>Request a client token</h2>
      <p>
        Choose cURL or Postman. The app ID and API key must belong to the same app.
      </p>
      <ApiRequestExample curl={tokenRequest} label="POST /v1/client-tokens" />

      <h2>Successful response</h2>
      <p>
        A successful request returns <code>201 Created</code>. The response is marked
        <code> no-store</code> because it contains a bearer token. The token is scoped to the
        authenticated app and expires after five minutes.
      </p>
      <CodeBlock language="http">{successResponse}</CodeBlock>

      <h2>Subject</h2>
      <p>
        The <code>subject</code> is the client identity chosen by your backend. The gateway
        preserves it exactly in the token. It accepts up to 256 UTF-8 bytes and rejects empty,
        whitespace-only, or control-character values.
      </p>

      <h2>Errors</h2>
      <p>
        Invalid JSON or a rejected subject returns <code>400</code>. Missing, invalid, rotated,
        or mismatched app credentials return <code>401</code>. Oversized bodies return
        <code>413</code>. Credential-store and signing failures return <code>500</code>.
      </p>
      <CodeBlock language="http">{errorResponses}</CodeBlock>

      <h2>Rotate credentials</h2>
      <ol>
        <li>Request a client token with the current app credential and confirm the response is <code>201</code>.</li>
        <li>Issue a replacement credential using the <Link href="/docs/bootstrap-and-credentials">bootstrap guide</Link>. The gateway can keep running.</li>
        <li>Repeat the token request with the old credential and confirm it returns <code>401</code>.</li>
        <li>Repeat with the replacement credential and confirm it returns <code>201</code>.</li>
      </ol>
      <p>
        Tokens tied to the previous credential stop verifying after rotation. Restarting the
        gateway also invalidates previously issued client tokens.
      </p>

      <h2>Next step</h2>
      <p>
        Client connection authentication is planned in the{" "}
        <Link href="/docs/authenticated-socket-io">Authenticated Socket.IO guide</Link>, which
        is currently marked Work in progress.
      </p>
    </article>
  );
}
