"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

type CodeBlockProps = {
  children: string;
  language?: string;
  copyable?: boolean;
};

export function CodeBlock({
  children,
  language = "text",
  copyable = true,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(children);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }
  return (
    <div className="relative my-4 min-w-0 overflow-hidden rounded-xl border bg-[#111827] text-slate-100">
      <div className="flex h-10 items-center justify-between border-b border-white/10 px-4 text-xs text-slate-400">
        <span>{language}</span>
        {copyable && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-slate-300 hover:text-white"
            onClick={copy}
            aria-label="Copy code"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        )}
      </div>
      <pre className="max-w-full overflow-x-auto whitespace-pre p-4 text-xs leading-6 sm:text-sm">
        <code className="whitespace-pre">{children}</code>
      </pre>
    </div>
  );
}
