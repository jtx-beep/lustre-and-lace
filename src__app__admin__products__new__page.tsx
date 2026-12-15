import { serviceDb } from "@/lib/db";
import { toEditor } from "@/lib/admin/product-form";
import { PageHeader } from "@/components/admin/ui";
import { ProductEditor } from "@/components/admin/ProductEditor";
import type { Category } from "@/lib/types";

export const metadata = { title: "New product" };

export default async function NewProduct() {
  const cats = (await serviceDb().select<Category>("categories", { order: [{ col: "sort_order" }] })).rows;
  return (
    <>
      <PageHeader back={{ href: "/admin/products", label: "Products" }} title="New product" description="Saved as a draft until you tick Published." />
      <ProductEditor initial={toEditor(null)} categories={cats} />
    </>
  );
}
