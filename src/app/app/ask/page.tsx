import type { Metadata } from "next";
import { RequireAuth } from "@/components/RequireAuth";
import { AskView } from "@/components/AskView";

export const metadata: Metadata = { title: "Ask" };

export default function Page() {
  return (
    <RequireAuth>
      <AskView />
    </RequireAuth>
  );
}
