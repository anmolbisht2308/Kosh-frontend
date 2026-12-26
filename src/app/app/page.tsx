import type { Metadata } from "next";
import { RequireAuth } from "@/components/RequireAuth";
import { Overview } from "@/components/overview/Overview";
import { InviteBanner } from "@/components/family/InviteBanner";

export const metadata: Metadata = { title: "My portfolio" };

export default function Page() {
  return (
    <RequireAuth>
      <InviteBanner />
      <Overview />
    </RequireAuth>
  );
}
