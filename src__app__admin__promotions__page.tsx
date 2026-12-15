import Link from "next/link";
import { Plus } from "lucide-react";
import { serviceDb } from "@/lib/db";
import { formatNaira } from "@/lib/pricing";
import { isoToLagosLocal } from "@/lib/admin/validate";
import { deleteBannerAction } from "@/lib/admin/promo-actions";
import { THEME_NAMES } from "@/lib/themes/definitions";
import { Badge, Card, Empty, PageHeader, type Tone } from "@/components/admin/ui";
import { BannerForm, PLACEMENTS } from "@/components/admin/BannerForm";
import { ConfirmButton } from "@/components/admin/FormBits";
import type { DiscountCode, PromoBanner } from "@/lib/types";

export const metadata = { title: "Promotions" };

const dt = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short", year: "numeric" }) : null);

function windowState(isActive: boolean, start: string | null, end: string | null, now: number, exhausted = false): [string, Tone] {
  if (!isActive) return ["Off", "neutral"];
  if (exhausted) return ["Used up", "neutral"];
  if (end && Date.parse(end) <= now) return ["Ended", "neutral"];
  if (start && Date.parse(start) > now) return ["Scheduled", "info"];
  return ["Live", "ok"];
}

export default async function AdminPromotions({ searchParams }: PageProps<"/admin/promotions">) {
  const sp = await searchParams;
  const db = serviceDb();
  const [codes, banners] = await Promise.all([
    db.select<DiscountCode>("discount_codes", { order: [{ col: "created_at", ascending: false }] }).then((r) => r.rows),
    db.select<PromoBanner>("promo_banners", { order: [{ col: "placement" }, { col: "sort_order" }] }).then((r) => r.rows),
  ]);
  const now = Date.now();
  return (
    <>
      <PageHeader title="Promotions" description="Discount codes customers enter at checkout, and banners across the store. Theme campaigns (like Black Friday) are set up in Themes." />
      {sp.deleted === "code" && <p role="status" className="mb-4 rounded-lg bg-[#e4f0e8] px-4 py-2.5 text-sm text-ad-ok">Discount code deleted.</p>}

      <Card title="Discount codes" actions={<Link href="/admin/promotions/codes/new" className="ad-btn ad-btn-primary"><Plus className="size-4" /> New code</Link>}>
        {codes.length === 0 ? <Empty title="No discount codes yet" /> : (
          <ul className="divide-y divide-ad-line">
            {codes.map((c) => {
              const [label, tone] = windowState(c.is_active, c.starts_at, c.expires_at, now, c.usage_limit != null && c.used_count >= c.usage_limit);
              return (
                <li key={c.id}>
                  <Link href={`/admin/promotions/codes/${c.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:bg-ad-bg/50 sm:flex-nowrap">
                    <span className="w-36 font-medium tracking-wide">{c.code}</span>
                    <span className="min-w-0 flex-1 text-sm text-ad-muted">
                      {c.type === "percentage" ? `${Number(c.value)}% off` : `${formatNaira(Number(c.value))} off`}
                      {Number(c.min_subtotal) > 0 && ` over ${formatNaira(Number(c.min_subtotal))}`}
                      {c.applies_to === "products" && `, ${c.product_ids.length} products`}
                      {c.expires_at && `, until ${dt(c.expires_at)}`}
                      {c.campaign_key && `, ${THEME_NAMES[c.campaign_key as keyof typeof THEME_NAMES] ?? c.campaign_key} campaign`}
                    </span>
                    <span className="text-sm tabular-nums text-ad-muted">{c.used_count}{c.usage_limit ? `/${c.usage_limit}` : ""} used</span>
                    <Badge tone={tone}>{label}</Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <Card title="Banners" description="Short promotional messages. Ended banners hide themselves.">
          {banners.length === 0 ? <Empty title="No banners yet" /> : (
            <ul className="space-y-3">
              {banners.map((b) => {
                const [label, tone] = windowState(b.is_active, b.starts_at, b.ends_at, now);
                return (
                  <li key={b.id} className="rounded-xl border border-ad-line">
                    <details>
                      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 p-3 [&::-webkit-details-marker]:hidden">
                        <span className="min-w-0 flex-1 basis-full sm:basis-auto"><span className="block font-medium">{b.title}</span><span className="block text-xs text-ad-muted">{PLACEMENTS[b.placement]}{b.ends_at ? `, until ${dt(b.ends_at)}` : ""}</span></span>
                        <Badge tone={tone}>{label}</Badge>
                        <span className="text-sm text-ad-brand">Edit</span>
                      </summary>
                      <div className="border-t border-ad-line p-3">
                        <BannerForm banner={b} toLocal={{ starts: isoToLagosLocal(b.starts_at), ends: isoToLagosLocal(b.ends_at) }} />
                        <form action={deleteBannerAction} className="mt-3 border-t border-ad-line pt-3">
                          <input type="hidden" name="id" value={b.id} />
                          <ConfirmButton message={`Delete the banner “${b.title}”?`}>Delete banner</ConfirmButton>
                        </form>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card title="Add a banner">
          <BannerForm toLocal={{ starts: "", ends: "" }} />
        </Card>
      </div>
    </>
  );
}
