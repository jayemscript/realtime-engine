import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "Changelog" };
export default function ChangelogPage() {
  return <article className="mx-auto max-w-3xl"><p className="text-sm font-medium text-primary">Release notes</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Changelog</h1><Card className="mt-8"><CardContent className="p-6"><div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-semibold">v0.1.1</h2><Badge>Current</Badge></div><p className="mt-3 text-muted-foreground">Working bootstrap and app credentials.</p><ul className="mt-5 list-disc space-y-2 pl-5 text-sm leading-6"><li>HTTP service with public root and health checks.</li><li>App scoped credentials with issuance and rotation.</li><li>Authenticated app check endpoint at <code>/v1/apps/current</code>.</li></ul><Link href="/docs/bootstrap-and-credentials" className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">Read the bootstrap guide <ArrowRight className="size-4"/></Link></CardContent></Card></article>;
}
