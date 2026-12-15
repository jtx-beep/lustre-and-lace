import { listMedia } from "@/lib/media";
import { serviceDb } from "@/lib/db";
import { getStoreSettings } from "@/lib/data/settings";
import { PageHeader } from "@/components/admin/ui";
import { MediaLibrary } from "@/components/admin/MediaLibrary";
import type { Category, Product, ProductImage, WebsiteContentRow, DraftRow } from "@/lib/types";

export const metadata = { title: "Media" };

export default async function AdminMedia() {
  const db = serviceDb();
  const [items, images, products, cats, content, drafts, settings] = await Promise.all([
    listMedia(),
    db.select<ProductImage>("product_images", {}).then((r) => r.rows),
    db.select<Product>("products", {}).then((r) => r.rows),
    db.select<Category>("categories", {}).then((r) => r.rows),
    db.select<WebsiteContentRow>("website_content", {}).then((r) => r.rows),
    db.select<DraftRow>("drafts", {}).then((r) => r.rows),
    getStoreSettings(),
  ]);
  const usedBy: Record<string, string[]> = {};
  const add = (url: string | null | undefined, who: string) => { if (url) (usedBy[url] ??= []).includes(who) || usedBy[url].push(who); };
  for (const i of images) add(i.url, products.find((p) => p.id === i.product_id)?.name ?? "a product");
  for (const c of cats) add(c.image_url, `${c.name} category`);
  const b = settings.branding;
  add(b.logo_url, "the logo"); add(b.logo_dark_url, "the dark logo"); add(b.favicon_url, "the tab icon");
  // Content and drafts: find any of our URLs inside the stored JSON.
  for (const row of [...content.map((c) => ({ label: `${c.key} page`, data: c.data })), ...drafts.map((d) => ({ label: `${d.key} draft`, data: d.data }))]) {
    const text = JSON.stringify(row.data);
    for (const it of items) if (text.includes(it.url)) add(it.url, row.label);
  }
  return (
    <>
      <PageHeader title="Media" description="Images for products, pages and branding. Pick from here anywhere you see “Choose image”." />
      <MediaLibrary initial={items} usedBy={usedBy} />
    </>
  );
}
