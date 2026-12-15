import { notFound } from "next/navigation";
import { serviceDb, f } from "@/lib/db";
import { toDiscountInitial } from "@/lib/admin/discount-form";
import { deleteDiscountAction } from "@/lib/admin/promo-actions";
import { THEME_KEYS, THEME_NAMES } from "@/lib/themes/definitions";
import { PageHeader } from "@/components/admin/ui";
import { DiscountForm } from "@/components/admin/DiscountForm";
import { ConfirmButton } from "@/components/admin/FormBits";
import type { DiscountCode, Product } from "@/lib/types";

export const metadata = { title: "Discount code" };

export default async function EditCode({ params, searchParams }: PageProps<"/admin/promotions/codes/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = serviceDb();
  const code = await db.first<DiscountCode>("discount_codes", [f.eq("id", id)]);
  if (!code) notFound();
  const products = (await db.select<Product>("products", { order: [{ col: "name" }] })).rows.map((p) => ({ id: p.id, name: p.name }));
  return (
    <>
      <PageHeader
        back={{ href: "/admin/promotions", label: "Promotions" }}
        title={code.code}
        actions={
          <form action={deleteDiscountAction}>
            <input type="hidden" name="id" value={code.id} />
            <ConfirmButton message={`Delete ${code.code}? Customers won’t be able to use it. Past orders keep their discount. To pause it instead, untick Active.`}>Delete</ConfirmButton>
          </form>
        }
      />
      {sp.created === "1" && <p role="status" className="mb-4 rounded-lg bg-[#e4f0e8] px-4 py-2.5 text-sm text-ad-ok">Discount code created.</p>}
      <DiscountForm key={code.updated_at} initial={toDiscountInitial(code)} products={products} themes={THEME_KEYS.map((k) => ({ key: k, name: THEME_NAMES[k] }))} />
    </>
  );
}
