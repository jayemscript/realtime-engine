import type { Metadata } from "next";
import { ClientTokenGuide } from "@/components/site/client-token-guide";

export const metadata: Metadata = { title: "Client token issuance" };
export default function Page() { return <ClientTokenGuide />; }
