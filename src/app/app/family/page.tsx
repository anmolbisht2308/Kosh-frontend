import type { Metadata } from "next";
import { RequireAuth } from "@/components/RequireAuth";
import { FamilyView } from "@/components/family/FamilyView";

export const metadata: Metadata = { title: "Family tree" };

export default function Page() {
  return (
    <RequireAuth>
      <FamilyView />
    </RequireAuth>
  );
}
