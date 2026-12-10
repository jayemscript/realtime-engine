"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Radio, X } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { CURRENT_DOCS_VERSION, guides } from "@/lib/docs";

function GuideLinks({ onSelect }: { onSelect?: () => void }) {
  const pathname = usePathname();
  return <nav aria-label="Documentation" className="space-y-1">
    <Link href="/" onClick={onSelect} className={`block rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent ${pathname === "/" ? "bg-accent" : ""}`}>Overview</Link>
    <p className="px-3 pb-1 pt-5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Guides</p>
    {guides.map((guide) => <Link key={guide.href} href={guide.href} onClick={onSelect} aria-current={pathname === guide.href ? "page" : undefined} className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm hover:bg-accent ${pathname === guide.href ? "bg-accent font-medium text-foreground" : "text-muted-foreground"}`}>
      <span>{guide.title}</span>
      <span className="text-[10px] uppercase tracking-wide">
        {guide.status === "planned" ? "WIP" : "Available"}
      </span>
    </Link>)}
    <p className="px-3 pb-1 pt-5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Project</p>
    <Link href="/changelog" onClick={onSelect} aria-current={pathname === "/changelog" ? "page" : undefined} className={`flex rounded-lg px-3 py-2 text-sm hover:bg-accent ${pathname === "/changelog" ? "bg-accent font-medium" : "text-muted-foreground"}`}>Changelog <span className="ml-auto">{CURRENT_DOCS_VERSION}</span></Link>
  </nav>;
}

export function DocsHeader() {
  const [open, setOpen] = useState(false);
  return <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
    <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-2 rounded-md font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"><Radio className="size-4" /></span>
        <span>Realtime Engine <span className="font-normal text-muted-foreground">Docs</span></span>
      </Link>
      <div className="flex items-center gap-3"><Badge variant="outline" className="hidden sm:inline-flex">EARLY DEVELOPMENT</Badge>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild><Button variant="outline" size="icon" className="md:hidden" aria-label="Open documentation menu"><Menu className="size-4" /></Button></SheetTrigger>
          <SheetContent side="right" className="w-[min(20rem,85vw)]">
            <SheetHeader><SheetTitle>Documentation</SheetTitle></SheetHeader>
            <div className="px-4"><GuideLinks onSelect={() => setOpen(false)} /></div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  </header>;
}

export function DocsSidebar() {
  return <aside className="sticky top-24 hidden h-[calc(100vh-7rem)] overflow-y-auto border-r pr-5 md:block">
    <GuideLinks />
  </aside>;
}
