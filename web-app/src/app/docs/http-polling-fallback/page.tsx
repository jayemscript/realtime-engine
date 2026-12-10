import type { Metadata } from "next";
import { PollingFallbackGuide } from "@/components/site/polling-fallback-guide";

export const metadata: Metadata = { title: "WebSocket and polling" };
export default function Page() { return <PollingFallbackGuide />; }
