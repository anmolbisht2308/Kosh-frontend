import type { Metadata } from "next";
import { RequireAuth } from "@/components/RequireAuth";
import { FamilyDashboardView } from "@/components/family/FamilyDashboardView";

export const metadata: Metadata = { title: "Family dashboard" };

export default function Page() {
  return (
    <RequireAuth>
      <FamilyDashboardView />
    </RequireAuth>
  );
}
