import type { Metadata } from "next";
import { MemoryManagementGuide } from "@/components/site/memory-management-guide";

export const metadata: Metadata = { title: "Memory management and Redis" };

export default function Page() {
  return <MemoryManagementGuide />;
}
