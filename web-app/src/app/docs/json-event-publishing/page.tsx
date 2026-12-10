import type { Metadata } from "next";
import { JsonEventPublishingGuide } from "@/components/site/json-event-publishing-guide";

export const metadata: Metadata = { title: "JSON event publishing" };
export default function Page() { return <JsonEventPublishingGuide />; }
