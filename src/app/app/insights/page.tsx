import type { Metadata } from "next";
import { RequireAuth } from "@/components/RequireAuth";
import { InsightsView } from "@/components/InsightsView";

export const metadata: Metadata = { title: "Insights" };

export default function Page() {
  return (
    <RequireAuth>
      <InsightsView />
    </RequireAuth>
  );
}
