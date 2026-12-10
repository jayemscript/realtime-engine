import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CURRENT_DOCS_VERSION } from "@/lib/docs";

export const metadata = { title: "Changelog" };

export default function ChangelogPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm font-medium text-primary">Release notes</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Changelog</h1>
      </div>

      <Card>
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-semibold">{CURRENT_DOCS_VERSION}</h2>
            <Badge>Current</Badge>
          </div>
          <p className="mt-3 text-muted-foreground">
            Authenticated realtime delivery is now available from app credential setup through
            Socket.IO connections, JSON event publishing, and polling fallback.
          </p>

          <h3 className="mt-6 font-semibold">Implemented</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6">
            <li>Start the gateway, check its public health endpoints, and issue or rotate app credentials.</li>
            <li>Exchange an app credential for a five-minute, app-scoped client token at <code>POST /v1/client-tokens</code>.</li>
            <li>Authenticate Socket.IO clients with a client token and receive the verified <code>ready</code> event.</li>
            <li>Publish arbitrary JSON envelopes at <code>POST /v1/events</code>; matching connected clients receive <code>realtime_event</code>.</li>
            <li>Connect over WebSocket or Engine.IO HTTP polling, with configurable heartbeat and client timeout defaults.</li>
          </ul>

          <h3 className="mt-6 font-semibold">Guides</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6">
            <li><Link href="/docs/bootstrap-and-credentials">Bootstrap and app credentials</Link></li>
            <li><Link href="/docs/client-token-issuance">Client token issuance</Link></li>
            <li><Link href="/docs/authenticated-socket-io">Authenticated Socket.IO</Link></li>
            <li><Link href="/docs/json-event-publishing">JSON event publishing</Link></li>
            <li><Link href="/docs/http-polling-fallback">WebSocket and HTTP polling fallback</Link></li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 sm:p-8">
          <h2 className="text-xl font-semibold">v0.1.1</h2>
          <p className="mt-3 text-muted-foreground">Initial HTTP bootstrap and app credentials release.</p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6">
            <li>Public root and health endpoints.</li>
            <li>Per-app credential issuance and rotation.</li>
            <li>Authenticated app check at <code>/v1/apps/current</code>.</li>
          </ul>
          <Link href="/docs/bootstrap-and-credentials" className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
            Read the bootstrap guide <ArrowRight className="size-4" />
          </Link>
        </CardContent>
      </Card>
    </article>
  );
}
