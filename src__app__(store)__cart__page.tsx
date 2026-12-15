import type { Metadata } from "next";
import { CartView } from "@/components/store/cart/CartView";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="container-x pb-20 pt-8 sm:pt-12">
      <h1 className="mb-8 font-heading text-4xl sm:text-5xl">Your bag</h1>
      <CartView />
    </div>
  );
}
