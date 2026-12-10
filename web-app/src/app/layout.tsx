import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteNavbar } from "@/components/site/site-navbar";
import { FaGithub } from "react-icons/fa";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Realtime Engine API Reference",
  description:
    "Realtime Engine Service",
  icons: {
    icon: "/logo.svg",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SiteNavbar />
        <main className="min-w-0 flex-1">{children}</main>
        <footer className="border-t bg-card/50">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-muted-foreground sm:px-6">
            <span>Realtime Engine · Realtime Websocket for Apps</span>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <nav
                aria-label="Project documents"
                className="flex flex-wrap gap-x-4 gap-y-2"
              >
                <a
                  href="https://github.com/jayemscript/realtime-engine/blob/main/README.md"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  README.md
                </a>
                <a
                  href="https://github.com/jayemscript/realtime-engine/blob/main/LICENSE"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  LICENSE
                </a>
                <a
                  href="https://github.com/jayemscript/realtime-engine/blob/main/SECURITY.md"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  SECURITY.md
                </a>
                <a
                  href="https://github.com/jayemscript/realtime-engine/blob/main/CONTRIBUTION.md"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  CONTRIBUTION.md
                </a>
                <a
                  href="https://github.com/jayemscript/realtime-engine/blob/main/CHANGELOG.md"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  CHANGELOG.md
                </a>
              </nav>
              <a
                href="https://github.com/jayemscript/realtime-engine"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 font-medium text-foreground underline-offset-4 hover:underline"
              >
                <FaGithub className="size-4" aria-hidden="true" />
                View source on GitHub
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
