import type { Metadata } from "next";
import { PolicyPage } from "@/components/store/pages/PolicyPage";

export const metadata: Metadata = { title: "Shipping policy" };

export default function Page() {
  return <PolicyPage contentKey="policy_shipping" />;
}
