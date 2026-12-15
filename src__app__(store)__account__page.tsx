import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { signOutAction } from "@/lib/auth/actions";
import { userDb, f } from "@/lib/db";
import { listOrdersForUser } from "@/lib/data/orders";
import { formatNaira } from "@/lib/pricing";
import { FULFILMENT_LABEL, PAYMENT_LABEL } from "@/components/store/order/OrderStatus";
import { AddressBook, ProfileForm } from "@/components/store/account/AccountForms";
import type { Address } from "@/lib/types";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const user = await requireUser("/account");
  const sp = await searchParams;
  const [orders, addresses] = await Promise.all([
    listOrdersForUser(user.id),
    (await userDb()).select<Address>("addresses", { filters: [f.eq("user_id", user.id)], order: [{ col: "is_default", ascending: false }, { col: "created_at" }] }).then((r) => r.rows),
  ]);

  return (
    <div className="container-x pb-20 pt-8 sm:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-4xl sm:text-5xl">Hello{user.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}</h1>
          <p className="mt-2 text-muted">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {user.role === "admin" && <Link href="/admin" className="btn btn-dark">Open admin</Link>}
          <Link href="/wishlist" className="btn btn-outline">Wishlist</Link>
          <form action={signOutAction}><button className="btn btn-outline">Sign out</button></form>
        </div>
      </div>
      {sp.denied === "admin" && (
        <p role="alert" className="mt-6 rounded-2xl bg-surface-alt px-4 py-3 text-sm">That area is for store administrators only.</p>
      )}

      <section className="mt-12" aria-labelledby="orders-h">
        <h2 id="orders-h" className="mb-5 font-heading text-2xl sm:text-3xl">Orders</h2>
        {orders.length === 0 ? (
          <p className="text-muted">No orders yet. <Link href="/shop" className="text-ink underline underline-offset-4">Start shopping</Link>.</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/order/${o.order_number}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4 hover:bg-surface-alt/50">
                  <span>
                    <span className="font-medium">{o.order_number}</span>
                    <span className="ml-3 text-sm text-muted">{new Date(o.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}</span>
                  </span>
                  <span className="flex items-center gap-4 text-sm">
                    <span className="text-muted">{o.fulfilment_status === "pending" ? PAYMENT_LABEL[o.payment_status] : FULFILMENT_LABEL[o.fulfilment_status]}</span>
                    <span className="font-medium tabular-nums">{formatNaira(o.total)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-14" aria-labelledby="addr-h">
        <h2 id="addr-h" className="mb-5 font-heading text-2xl sm:text-3xl">Addresses</h2>
        <AddressBook addresses={addresses} />
      </section>

      <section className="mt-14 max-w-2xl" aria-labelledby="profile-h">
        <h2 id="profile-h" className="mb-5 font-heading text-2xl sm:text-3xl">Profile</h2>
        <ProfileForm fullName={user.fullName ?? ""} phone={user.phone ?? ""} email={user.email} />
      </section>
    </div>
  );
}
