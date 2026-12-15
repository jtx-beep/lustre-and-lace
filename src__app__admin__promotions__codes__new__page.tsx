import { serviceDb } from "@/lib/db";
import { toDiscountInitial } from "@/lib/admin/discount-form";
import { THEME_KEYS, THEME_NAMES } from "@/lib/themes/definitions";
import { PageHeader } from "@/components/admin/ui";
import { DiscountForm } from "@/components/admin/DiscountForm";
import type { Product } from "@/lib/types";

export const metadata = { title: "New discount code" };

export default async function NewCode() {
  const products = (await serviceDb().select<Product>("products", { order: [{ col: "name" }] })).rows.map((p) => ({ id: p.id, name: p.name }));
  return (
    <>
      <PageHeader back={{ href: "/admin/promotions", label: "Promotions" }} title="New discount code" />
      <DiscountForm initial={toDiscountInitial(null)} products={products} themes={THEME_KEYS.map((k) => ({ key: k, name: THEME_NAMES[k] }))} />
    </>
  );
}
