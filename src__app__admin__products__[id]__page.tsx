import Link from "next/link";
import { notFound } from "next/navigation";
import { serviceDb, f } from "@/lib/db";
import { toEditor } from "@/lib/admin/product-form";
import { deleteProductAction } from "@/lib/admin/products";
import { PageHeader } from "@/components/admin/ui";
import { ProductEditor } from "@/components/admin/ProductEditor";
import { ConfirmButton } from "@/components/admin/FormBits";
import type { Category, Product, ProductImage, ProductVariant } from "@/lib/types";

export const metadata = { title: "Edit product" };

export default async function EditProduct({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = serviceDb();
  const p = await db.first<Product>("products", [f.eq("id", id)]);
  if (!p) notFound();
  const [images, variants, cats] = await Promise.all([
    db.select<ProductImage>("product_images", { filters: [f.eq("product_id", id)] }).then((r) => r.rows),
    db.select<ProductVariant>("product_variants", { filters: [f.eq("product_id", id)] }).then((r) => r.rows),
    db.select<Category>("categories", { order: [{ col: "sort_order" }] }).then((r) => r.rows),
  ]);
  return (
    <>
      <PageHeader
        back={{ href: "/admin/products", label: "Products" }}
        title={p.name}
        description={p.is_published ? "Published" : "Draft: not visible in the shop"}
        actions={
          <>
            {p.is_published && <Link href={`/product/${p.slug}`} target="_blank" className="ad-btn ad-btn-outline">View in shop</Link>}
            <form action={deleteProductAction}>
              <input type="hidden" name="id" value={p.id} />
              <ConfirmButton message={`Delete “${p.name}”? This can’t be undone. Past orders keep their item details. To hide it instead, untick Published.`}>Delete</ConfirmButton>
            </form>
          </>
        }
      />
      {sp.created === "1" && <p role="status" className="mb-4 rounded-lg bg-[#e4f0e8] px-4 py-2.5 text-sm text-ad-ok">Product created.</p>}
      <ProductEditor key={p.updated_at} initial={toEditor(p, images, variants)} categories={cats} />
    </>
  );
}
