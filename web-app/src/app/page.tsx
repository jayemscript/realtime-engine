import Link from "next/link";
import { ArrowRight, ArrowUpRight, Radio, ShieldCheck, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CURRENT_DOCS_VERSION, guides } from "@/lib/docs";

export default function Home() {
  return <div className="mx-auto max-w-4xl">
    <div className="mb-8 flex flex-wrap items-center gap-3"><Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">EARLY DEVELOPMENT</Badge><Link href="/changelog" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">{CURRENT_DOCS_VERSION} <ArrowUpRight className="size-3.5" /></Link></div>
    <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">Realtime updates, <span className="text-primary">your way.</span></h1>
    <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">A standalone gateway for routing JSON from trusted backends to authenticated client connections. Start with the working HTTP bootstrap and app credentials.</p>
    <div className="mt-8 flex flex-wrap gap-3"><Button asChild size="lg"><Link href="/docs/bootstrap-and-credentials">Get started <ArrowRight className="size-4" /></Link></Button><Button variant="outline" size="lg" asChild><Link href="/changelog">What’s new in {CURRENT_DOCS_VERSION}</Link></Button></div>
    <div className="mt-14 grid gap-4 sm:grid-cols-3">{[{icon:Terminal,title:"Start in minutes",description:"Run the gateway locally and check its HTTP endpoints."},{icon:ShieldCheck,title:"App credentials",description:"Issue and rotate a separate credential for each app."},{icon:Radio,title:"Live event delivery",description:"Authenticate Socket.IO clients and publish app-scoped JSON."}].map(({icon:Icon,title,description})=><Card key={title} className="bg-card/70"><CardHeader><Icon className="mb-2 size-5 text-primary"/><CardTitle className="text-base">{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader></Card>)}</div>
    <section className="mt-16"><div className="mb-5"><p className="text-sm font-medium text-primary">Documentation</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Choose a guide</h2></div><div className="grid gap-3 sm:grid-cols-2">{guides.map(guide=><Link key={guide.href} href={guide.href} className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Card className="h-full transition-colors group-hover:border-primary/50"><CardContent className="flex h-full items-start justify-between gap-4 p-5"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{guide.title}</h3>{guide.status==="available"?<Badge>Available</Badge>:<Badge variant="secondary">Work in progress</Badge>}</div><p className="mt-2 text-sm leading-6 text-muted-foreground">{guide.summary}</p></div><ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1"/></CardContent></Card></Link>)}</div></section>
  </div>;
}
