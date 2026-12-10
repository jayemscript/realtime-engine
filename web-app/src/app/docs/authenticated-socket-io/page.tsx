import type { Metadata } from "next";
import { SocketIoGuide } from "@/components/site/socket-io-guide";

export const metadata: Metadata = { title: "Authenticated Socket.IO" };
export default function Page() { return <SocketIoGuide />; }
