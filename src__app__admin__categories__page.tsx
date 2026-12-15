import { serviceDb } from "@/lib/db";
import { deleteCategoryAction } from "@/lib/admin/catalog-actions";
import { Badge, Card, PageHeader } from "@/components/admin/ui";
import { CategoryForm } from "@/components/admin/CategoryForm";
import { ConfirmButton } from "@/components/admin/FormBits";
import type { Category, Product } from "@/lib/types";

export const metadata = { title: "Categories" };

export default async function AdminCategories() {
  const db = serviceDb();
  const [cats, products] = await Promise.all([
    db.select<Category>("categories", { order: [{ col: "sort_order" }, { col: "name" }] }).then((r) => r.rows),
    db.select<Product>("products", {}).then((r) => r.rows),
  ]);
  return (
    <>
      <PageHeader title="Categories" description="Collections shoppers browse in the shop menu and on the homepage." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <ul className="min-w-0 space-y-3">
          {cats.map((c) => {
            const count = products.filter((p) => p.category_id === c.id).length;
            return (
              <li key={c.id} className="ad-card">
                <details>
                  <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{c.name}</span>
                      <span className="block text-sm text-ad-muted">{count} product{count === 1 ? "" : "s"}, /shop/{c.slug}</span>
                    </span>
                    {!c.is_active && <Badge>Hidden</Badge>}
                    <span className="text-sm text-ad-brand">Edit</span>
                  </summary>
                  <div className="border-t border-ad-line p-4">
                    <CategoryForm category={c} />
                    <form action={deleteCategoryAction} className="mt-4 border-t border-ad-line pt-4">
                      <input type="hidden" name="id" value={c.id} />
                      <ConfirmButton message={`Delete “${c.name}”? ${count ? `Its ${count} product${count === 1 ? "" : "s"} will stay in the shop without a category.` : ""}`}>Delete category</ConfirmButton>
                    </form>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
        <Card title="Add a category">
          <CategoryForm />
        </Card>
      </div>
    </>
  );
}
