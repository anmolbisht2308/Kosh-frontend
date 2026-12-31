import type { Metadata } from "next";
import { RequireAuth } from "@/components/RequireAuth";
import { GoalsView } from "@/components/GoalsView";

export const metadata: Metadata = { title: "Goals" };

export default function Page() {
  return (
    <RequireAuth>
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        <GoalsView />
      </main>
    </RequireAuth>
  );
}
