import type { Metadata } from "next";
import { PolicyPage } from "@/components/store/pages/PolicyPage";

export const metadata: Metadata = { title: "Terms and conditions" };

export default function Page() {
  return <PolicyPage contentKey="policy_terms" />;
}
