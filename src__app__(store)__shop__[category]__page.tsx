import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listCategories } from "@/lib/data/catalog";
import { ShopView } from "@/components/store/shop/ShopView";

export async function generateMetadata({ params }: PageProps<"/shop/[category]">): Promise<Metadata> {
  const { category } = await params;
  const c = (await listCategories()).find((x) => x.slug === category);
  return c ? { title: c.name, description: c.description ?? undefined } : { title: "Not found" };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/shop/[category]">) {
  const { category } = await params;
  const categories = await listCategories();
  if (!categories.some((c) => c.slug === category)) notFound();
  return <ShopView params={await searchParams} categorySlug={category} />;
}
