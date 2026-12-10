import type { Metadata } from "next";
import { GuidePage } from "@/components/site/guide-page";

export const metadata: Metadata = { title: "Authenticated Socket.IO" };
export default function Page() { return <GuidePage slug="authenticated-socket-io" />; }
