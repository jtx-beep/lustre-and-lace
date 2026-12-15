import { serviceDb } from "@/lib/db";
import { getStoreSettings } from "@/lib/data/settings";
import { deleteZoneAction } from "@/lib/admin/shipping-actions";
import { formatNaira } from "@/lib/pricing";
import { NIGERIAN_STATES } from "@/lib/nigeria";
import { Badge, Card, PageHeader } from "@/components/admin/ui";
import { ShippingSettingsForm, ZoneForm } from "@/components/admin/ShippingForms";
import { ConfirmButton } from "@/components/admin/FormBits";
import type { ShippingZone } from "@/lib/types";

export const metadata = { title: "Shipping" };

export default async function AdminShipping() {
  const [zones, { shipping }] = await Promise.all([
    serviceDb().select<ShippingZone>("shipping_zones", { order: [{ col: "sort_order" }] }).then((r) => r.rows),
    getStoreSettings(),
  ]);
  const owner: Record<string, string> = {};
  for (const z of zones) if (z.is_active) for (const s of z.states) owner[s] = z.name;
  const takenExcept = (id: string) => {
    const out: Record<string, string> = {};
    for (const z of zones) if (z.is_active && z.id !== id) for (const s of z.states) out[s] = z.name;
    return out;
  };
  const uncovered = NIGERIAN_STATES.filter((s) => !owner[s]);

  return (
    <>
      <PageHeader title="Shipping" description="Delivery fees by state. Checkout always recalculates the fee on the server from these settings." />
      {uncovered.length > 0 && (
        <p className="mb-4 rounded-lg bg-[#fbf3e3] px-4 py-2.5 text-sm text-[#5e4614]">
          {uncovered.length} state{uncovered.length === 1 ? " isn’t" : "s aren’t"} in a zone ({uncovered.slice(0, 6).join(", ")}{uncovered.length > 6 ? "…" : ""}).{" "}
          {shipping.fallback_fee == null ? "Customers there can’t check out for delivery." : `They pay the fallback fee of ${formatNaira(shipping.fallback_fee)}.`}
        </p>
      )}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_28rem] xl:items-start">
        <div className="min-w-0 space-y-3">
          {zones.map((z) => (
            <details key={z.id} className="ad-card">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 p-4 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1 basis-full sm:basis-auto">
                  <span className="block font-medium">{z.name}</span>
                  <span className="block truncate text-sm text-ad-muted">{z.states.join(", ")}</span>
                </span>
                <span className="text-sm tabular-nums">{formatNaira(Number(z.base_fee))}</span>
                <span className="text-sm text-ad-muted">{z.eta_min_days}–{z.eta_max_days} days</span>
                {!z.is_active && <Badge>Off</Badge>}
                <span className="text-sm text-ad-brand">Edit</span>
              </summary>
              <div className="border-t border-ad-line p-4">
                <ZoneForm zone={z} taken={takenExcept(z.id)} />
                <form action={deleteZoneAction} className="mt-4 border-t border-ad-line pt-4">
                  <input type="hidden" name="id" value={z.id} />
                  <ConfirmButton message={`Delete the ${z.name} zone? Its states will use the fallback fee.`}>Delete zone</ConfirmButton>
                </form>
              </div>
            </details>
          ))}
          <Card title="Add a zone"><ZoneForm taken={owner} /></Card>
        </div>
        <Card title="Delivery options"><ShippingSettingsForm s={shipping} /></Card>
      </div>
    </>
  );
}
