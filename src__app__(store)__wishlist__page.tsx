import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/session";
import { WishlistView } from "@/components/store/WishlistView";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default async function WishlistPage() {
  const user = await getSessionUser();
  return (
    <div className="container-x pb-20 pt-8 sm:pt-12">
      <h1 className="mb-8 font-heading text-4xl sm:text-5xl">Wishlist</h1>
      <WishlistView signedIn={!!user} />
    </div>
  );
}
