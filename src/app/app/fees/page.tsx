import type { Metadata } from "next";
import { RequireAuth } from "@/components/RequireAuth";
import { FeesView } from "@/components/FeesView";

export const metadata: Metadata = { title: "Fees" };

export default function Page() {
  return (
    <RequireAuth>
      <FeesView />
    </RequireAuth>
  );
}
