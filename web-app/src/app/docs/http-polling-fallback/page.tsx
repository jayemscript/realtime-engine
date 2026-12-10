import type { Metadata } from "next";
import { GuidePage } from "@/components/site/guide-page";

export const metadata: Metadata = { title: "HTTP polling fallback" };
export default function Page() { return <GuidePage slug="http-polling-fallback" />; }
