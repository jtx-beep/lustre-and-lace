import type { Metadata } from "next";
import { ShopView } from "@/components/store/shop/ShopView";

export const metadata: Metadata = {
  title: "Shop human hair wigs",
  description: "Bone straight, Burmese curly, frontal and closure wigs in 100% human hair, delivered across Nigeria.",
};

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  return <ShopView params={await searchParams} />;
}
