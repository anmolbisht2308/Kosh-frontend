import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { FinderView } from "@/components/FinderView";

export const metadata: Metadata = { title: "Find a card or fund" };

export default function Page() {
  return (
    <RequireAuth>
      <Suspense>
        <FinderView />
      </Suspense>
    </RequireAuth>
  );
}
