import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/session";
import { userDb, f } from "@/lib/db";
import { isPaystackConfigured } from "@/lib/env";
import { CheckoutForm } from "@/components/store/cart/CheckoutForm";
import type { Address } from "@/lib/types";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const sp = await searchParams;
  const user = await getSessionUser();
  const addresses = user
    ? (await (await userDb()).select<Address>("addresses", { filters: [f.eq("user_id", user.id)], order: [{ col: "is_default", ascending: false }, { col: "created_at" }] })).rows
    : [];
  return (
    <div className="container-x pb-20 pt-8 sm:pt-12">
      <h1 className="mb-8 font-heading text-4xl sm:text-5xl">Checkout</h1>
      <CheckoutForm
        user={user ? { fullName: user.fullName, email: user.email, phone: user.phone } : null}
        addresses={addresses.map((a) => ({ id: a.id, label: a.label, full_name: a.full_name, phone: a.phone, address_line: a.address_line, city: a.city, state: a.state, is_default: a.is_default }))}
        paystackReady={isPaystackConfigured()}
        cancelled={sp.cancelled === "1" || typeof sp.payment === "string"}
      />
    </div>
  );
}
