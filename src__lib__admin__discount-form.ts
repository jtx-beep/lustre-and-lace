import "server-only";
import { isoToLagosLocal } from "./validate";
import type { DiscountInitial } from "@/components/admin/DiscountForm";
import type { DiscountCode } from "../types";

export function toDiscountInitial(d: DiscountCode | null): DiscountInitial {
  return {
    id: d?.id, code: d?.code ?? "", description: d?.description ?? "", type: d?.type ?? "percentage", value: d ? String(d.value) : "",
    min_subtotal: d ? String(d.min_subtotal) : "0", starts_at: isoToLagosLocal(d?.starts_at), expires_at: isoToLagosLocal(d?.expires_at),
    usage_limit: d?.usage_limit ? String(d.usage_limit) : "", used_count: d?.used_count ?? 0, applies_to: d?.applies_to ?? "all",
    product_ids: d?.product_ids ?? [], campaign_key: d?.campaign_key ?? "", is_active: d?.is_active ?? true,
  };
}
