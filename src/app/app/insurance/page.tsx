import type { Metadata } from "next";
import { RequireAuth } from "@/components/RequireAuth";
import { InsuranceView } from "@/components/InsuranceView";

export const metadata: Metadata = { title: "Insurance" };

export default function Page() {
  return (
    <RequireAuth>
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        <InsuranceView />
      </main>
    </RequireAuth>
  );
}
