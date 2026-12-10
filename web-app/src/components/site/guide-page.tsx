import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CodeBlock } from "@/components/site/code-block";
import { ApiRequestExample } from "@/components/site/api-request-example";
import { guides } from "@/lib/docs";

const gatewayEnvironment = `GATEWAY_BIND=0.0.0.0:8080
GATEWAY_HEARTBEAT_INTERVAL_SECS=15
GATEWAY_CLIENT_TIMEOUT_SECS=30`;

const bffEnvironment = `REALTIME_ENGINE_URL=http://127.0.0.1:8080
REALTIME_APP_ID=example_app
REALTIME_ENGINE_HEALTH=http://127.0.0.1:8080/health
REALTIME_CREDENTIAL_KEY=<paste-issued-credential>`;

const issueCredential = "make issue_credential app_name=example_app";
const powershellIssue = '$env:REALTIME_ISSUE_APP_NAME = "example_app"\ncargo run --quiet -- issue-credential';
const currentAppRequest = `curl --request GET 'http://127.0.0.1:8080/v1/apps/current' \\
  --header 'x-app-id: example_app' \\
  --header 'x-api-key: <app-credential>'`;
const healthRequests = "curl --include http://127.0.0.1:8080/\ncurl --include http://127.0.0.1:8080/health";

export function GuidePage({ slug }: { slug: string }) {
  const guide = guides.find((item) => item.href.endsWith(slug));

  if (!guide) return null;

  if (guide.status === "planned") {
    return (
      <article className="api-markdown mx-auto min-w-0 max-w-3xl">
        <Badge variant="secondary">Work in progress</Badge>
        <h1>{guide.title}</h1>
        <p>{guide.summary}</p>
        <Card className="mt-8">
          <CardContent className="p-5 text-sm leading-7 text-muted-foreground">
            This feature is planned for a future release. Read the{" "}
            <Link href="/docs/bootstrap-and-credentials">available bootstrap guide</Link> to get
            started with the gateway.
          </CardContent>
        </Card>
      </article>
    );
  }

  return (
    <article className="api-markdown mx-auto min-w-0 max-w-3xl">
      <Badge>Available in v0.1.1</Badge>
      <h1>Bootstrap and app credentials</h1>
      <p>
        Start the gateway, create an app credential, and make your first HTTP checks. You can use
        cURL in a terminal or import the examples into Postman.
      </p>

      <h2>1. Start the gateway</h2>
      <p>From the repository root, run:</p>
      <CodeBlock language="shell">make dev</CodeBlock>
      <p>
        The gateway listens on <code>0.0.0.0:8080</code>. For local requests, use the base URL{" "}
        <code>http://127.0.0.1:8080</code>.
      </p>
      <h3>Check that it is running</h3>
      <p>Open this URL in a browser or send it as a GET request in Postman:</p>
      <CodeBlock language="URL">http://127.0.0.1:8080/health</CodeBlock>
      <p>Expected response:</p>
      <CodeBlock language="Response · 200 OK" copyable={false}>{`{"status":"ok"}`}</CodeBlock>

      <h2>2. Optional gateway settings</h2>
      <p>
        These settings belong to the gateway process. Copy <code>.env.example</code> to{" "}
        <code>.env</code> in the repository root only if you want to change the defaults. Each
        line is a separate setting.
      </p>
      <CodeBlock language="Gateway .env">{gatewayEnvironment}</CodeBlock>
      <ul>
        <li><code>GATEWAY_BIND</code> — address and port for HTTP and Socket.IO. Default: <code>0.0.0.0:8080</code>.</li>
        <li><code>GATEWAY_HEARTBEAT_INTERVAL_SECS</code> — seconds between Socket.IO pings. Default: <code>15</code>.</li>
        <li><code>GATEWAY_CLIENT_TIMEOUT_SECS</code> — seconds to wait for a client pong before closing the connection. Default: <code>30</code>.</li>
      </ul>
      <p>The two timer settings must be positive whole numbers. The event publish body limit is fixed at 65,536 bytes.</p>

      <h2>3. Issue an app credential</h2>
      <p>
        Run this from the repository root. The gateway prints the credential once and stores a
        verification record under <code>keys/</code>.
      </p>
      <CodeBlock language="shell">{issueCredential}</CodeBlock>
      <p>PowerShell equivalent:</p>
      <CodeBlock language="PowerShell">{powershellIssue}</CodeBlock>
      <p>
        Save the printed credential in your backend&apos;s secret environment. Running the command
        again for the same app rotates the credential; the old one stops working without a gateway
        restart. A different app name gets a separate credential.
      </p>

      <h2>4. BFF or backend settings</h2>
      <p>
        These <code>REALTIME_*</code> values are for the backend that calls the gateway. They do
        not configure the gateway itself. Keep <code>REALTIME_CREDENTIAL_KEY</code> secret on the
        backend; never put it in a browser or mobile app.
      </p>
      <CodeBlock language="BFF .env">{bffEnvironment}</CodeBlock>
      <ul>
        <li><code>REALTIME_ENGINE_URL</code> — base URL used by the backend to call the gateway.</li>
        <li><code>REALTIME_APP_ID</code> — app name associated with the credential.</li>
        <li><code>REALTIME_ENGINE_HEALTH</code> — URL the backend can check to confirm the gateway is healthy.</li>
        <li><code>REALTIME_CREDENTIAL_KEY</code> — credential printed by the issue command.</li>
      </ul>

      <h2>5. Check the public endpoints</h2>
      <p>These checks are public and do not need authentication:</p>
      <CodeBlock language="cURL">{healthRequests}</CodeBlock>
      <p>Expected responses:</p>
      <CodeBlock language="GET / · 200 OK" copyable={false}>{`{"service":"realtime-engine","status":"ok"}`}</CodeBlock>
      <CodeBlock language="GET /health · 200 OK" copyable={false}>{`{"status":"ok"}`}</CodeBlock>

      <h2>6. Check the app credential</h2>
      <p>
        Send <code>GET /v1/apps/current</code> with your app ID and the credential from the issue
        command. Choose cURL or Postman:
      </p>
      <ApiRequestExample curl={currentAppRequest} label="Authenticated app check" />
      <p>
        A matching pair returns <code>200</code> with the app ID. Missing, invalid, rotated, or
        mismatched credentials return <code>401</code> with <code>{`{"error":"unauthorized"}`}</code>.
      </p>
      <h3>Confirm a rotation</h3>
      <ol>
        <li>Check that the current credential returns <code>200</code>.</li>
        <li>Run the issue command again for <code>example_app</code> and save its new output.</li>
        <li>The previous credential should now return <code>401</code>; the new one should return <code>200</code>.</li>
      </ol>

      <h2>Next: manage memory and Redis</h2>
      <p>
        Learn how the gateway uses memory by default, checks Redis automatically, and falls back
        when Redis is unavailable in the <Link href="/docs/memory-management">Memory management and Redis guide</Link>.
      </p>
    </article>
  );
}
