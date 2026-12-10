import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CodeBlock } from "@/components/site/code-block";
import { ApiRequestExample } from "@/components/site/api-request-example";
import { guides } from "@/lib/docs";

const shellCommand = 'make issue_credential app_name=example_app';
const powershellCommand = '$env:REALTIME_ISSUE_APP_NAME = "example_app"\ncargo run --quiet -- issue-credential';
const environment = 'REALTIME_ENGINE_URL=http://127.0.0.1:8080\nREALTIME_APP_ID=example_app\nREALTIME_ENGINE_HEALTH=http://127.0.0.1:8080/health\nREALTIME_CREDENTIAL_KEY=<paste-issued-credential>';
const publicChecks = "curl --include http://127.0.0.1:8080/\ncurl --include http://127.0.0.1:8080/health";
const currentAppRequest = `curl --request GET 'http://127.0.0.1:8080/v1/apps/current' \\
  --header 'x-app-id: example_app' \\
  --header 'x-api-key: <app-credential>'`;

export function GuidePage({ slug }: { slug: string }) {
  const guide = guides.find((item) => item.href.endsWith(slug));
  if (!guide) return null;
  if (guide.status === "planned") return <article className="mx-auto max-w-3xl"><Badge variant="secondary">Work in progress</Badge><h1 className="mt-5 text-3xl font-semibold">{guide.title}</h1><p className="mt-4 text-lg text-muted-foreground">{guide.summary}</p><Card className="mt-8"><CardContent className="p-5 text-sm leading-7 text-muted-foreground">This feature is planned for a future release. <Link className="text-primary underline" href="/docs/bootstrap-and-credentials">Read the available bootstrap guide.</Link></CardContent></Card></article>;
  return <article className="mx-auto max-w-3xl min-w-0"><Badge>Available in v0.1.1</Badge><h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">Bootstrap and app credentials</h1><p className="mt-4 text-lg leading-8 text-muted-foreground">Run the gateway, issue an app credential, and verify the HTTP service with cURL or Postman.</p><div className="prose-doc mt-10"><h2>Start the gateway</h2><p>From the repository root, run the service. It listens on <code>0.0.0.0:8080</code>. Set <code>GATEWAY_BIND</code> to change the listener.</p><CodeBlock language="shell">make dev</CodeBlock><h2>Issue credentials</h2><p>The credential prints once and the verification record is saved under <code>keys/</code>. Run the command again to rotate it. Rotation takes effect without restarting the gateway.</p><CodeBlock language="shell">{shellCommand}</CodeBlock><p>PowerShell equivalent:</p><CodeBlock language="powershell">{powershellCommand}</CodeBlock><h2>BFF environment</h2><CodeBlock language="dotenv">{environment}</CodeBlock><h2>Check public endpoints</h2><p>Use <code>http://127.0.0.1:8080</code> as the base URL. These health checks do not require authentication.</p><CodeBlock language="bash">{publicChecks}</CodeBlock><h2>Check your app credential</h2><p>Use the authenticated app check to confirm that the app ID and credential match.</p><ApiRequestExample curl={currentAppRequest} label="GET /v1/apps/current" /><p>A matching pair returns <code>200</code> and the app ID. Missing, invalid, or mismatched credentials return <code>401</code> with <code>{`{"error":"unauthorized"}`}</code>.</p><h3>Check rotation</h3><ol><li>Confirm the current credential returns <code>200</code>.</li><li>Run the credential command again.</li><li>Confirm the old credential returns <code>401</code> and the new credential returns <code>200</code>.</li></ol></div></article>;
}
