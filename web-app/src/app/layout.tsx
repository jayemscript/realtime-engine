import type { Metadata } from "next";
import { DocsHeader, DocsSidebar } from "@/components/site/docs-nav";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Realtime Engine Docs", template: "%s · Realtime Engine" },
  description: "Build with the Realtime Engine HTTP gateway.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground antialiased">
        <DocsHeader />
        <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 px-4 sm:px-6 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-10">
          <DocsSidebar />
          <main className="min-w-0 py-8 sm:py-12">{children}</main>
        </div>
        <footer className="border-t"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-muted-foreground sm:px-6"><span>Realtime Engine · Early development</span><a href="https://github.com/jayemscript/realtime-engine" className="underline-offset-4 hover:text-foreground hover:underline">View source on GitHub</a></div></footer>
      </body>
    </html>
  );
}
