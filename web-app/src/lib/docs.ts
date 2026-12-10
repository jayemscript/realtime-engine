type Guide = {
  href: string;
  title: string;
  status: "available" | "planned";
  summary: string;
};

export const CURRENT_DOCS_VERSION = "v0.1.5";

export const guides: readonly Guide[] = [
  { href: "/docs/bootstrap-and-credentials", title: "Bootstrap & credentials", status: "available", summary: "Run the gateway and issue app credentials." },
  { href: "/docs/client-token-issuance", title: "Client token issuance", status: "available", summary: "Issue five-minute client tokens from an authenticated backend." },
  { href: "/docs/authenticated-socket-io", title: "Authenticated Socket.IO", status: "available", summary: "Connect clients with short-lived, app-scoped tokens over WebSocket." },
  { href: "/docs/json-event-publishing", title: "JSON event publishing", status: "available", summary: "Publish app-scoped JSON to connected clients." },
  { href: "/docs/http-polling-fallback", title: "WebSocket and polling", status: "available", summary: "Use WebSocket with HTTP polling fallback." },
  { href: "/docs/memory-management", title: "Memory and Redis", status: "available", summary: "See how the gateway limits traffic and falls back when Redis is unavailable." },
] as const;
