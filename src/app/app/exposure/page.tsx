import type { Metadata } from "next";
import { RequireAuth } from "@/components/RequireAuth";
import { ExposureView } from "@/components/ExposureView";

export const metadata: Metadata = { title: "Exposure" };

export default function Page() {
  return (
    <RequireAuth>
      <ExposureView />
    </RequireAuth>
  );
}
