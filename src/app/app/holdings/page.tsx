import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { Holdings, HoldingsSkeleton } from "@/components/dashboard/Holdings";

export const metadata: Metadata = { title: "Holdings" };

// Holdings reads its filters from the URL (useSearchParams), so it renders inside a Suspense boundary.
export default function Page() {
  return (
    <RequireAuth>
      <Suspense fallback={<HoldingsSkeleton />}>
        <Holdings />
      </Suspense>
    </RequireAuth>
  );
}
