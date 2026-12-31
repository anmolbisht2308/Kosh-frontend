import type { Metadata } from "next";
import { RequireAuth } from "@/components/RequireAuth";
import { TaxView } from "@/components/TaxView";

export const metadata: Metadata = { title: "Capital gains and tax" };

export default function Page() {
  return (
    <RequireAuth>
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        <TaxView />
      </main>
    </RequireAuth>
  );
}
