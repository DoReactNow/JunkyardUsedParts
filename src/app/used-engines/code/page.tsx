import type { Metadata } from "next";
import { CodeIndexPage } from "@/components/code-page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Used Engines by Engine Code: HEMI, Triton, Pentastar, GM, Toyota",
  description: "Shop used engines by engine: 5.7L HEMI, 5.4L Triton, 3.6L Pentastar, 3.5L EcoBoost, GM option codes (LMG, LC9) and Toyota and Nissan engine codes. VIN-matched, 3-month warranty.",
  alternates: { canonical: "/used-engines/code" },
};

export default function Page() {
  return <CodeIndexPage kind="used-engines" />;
}
