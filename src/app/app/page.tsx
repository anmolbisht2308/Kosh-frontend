import type { Metadata } from "next";
import { RequireAuth } from "@/components/RequireAuth";
import { Overview } from "@/components/overview/Overview";

export const metadata: Metadata = { title: "My portfolio" };

export default function Page() {
  return (
    <RequireAuth>
      <Overview />
    </RequireAuth>
  );
}
