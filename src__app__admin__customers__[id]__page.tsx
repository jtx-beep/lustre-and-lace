import Link from "next/link";
import { notFound } from "next/navigation";
import { serviceDb, f } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { normaliseOrder } from "@/lib/data/orders";
import { formatNaira } from "@/lib/pricing";
import { Badge, Card, Empty, PageHeader, Stat } from "@/components/admin/ui";
import { FulfilmentBadge, PaymentBadge } from "@/components/admin/status";
import { RoleForm } from "@/components/admin/RoleForm";
import type { Address, Order, Profile } from "@/lib/types";

export const metadata = { title: "Customer" };

export default async function AdminCustomer({ params }: PageProps<"/admin/customers/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireAdmin();
  const db = serviceDb();
  const p = await db.first<Profile>("profiles", [f.eq("id", id)]);
  if (!p) notFound();
  const [orders, addresses] = await Promise.all([
    db.select<Order>("orders", { filters: [f.eq("user_id", id)], order: [{ col: "created_at", ascending: false }] }).then((r) => r.rows.map(normaliseOrder)),
    db.select<Address>("addresses", { filters: [f.eq("user_id", id)] }).then((r) => r.rows),
  ]);
  const paid = orders.filter((o) => o.payment_status === "paid");
  const spent = paid.reduce((s, o) => s + o.total, 0);
  return (
    <>
      <PageHeader back={{ href: "/admin/customers", label: "Customers" }} title={p.full_name ?? p.email} description={`Joined ${new Date(p.created_at).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium" })}`} />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Orders" value={String(orders.length)} />
        <Stat label="Spent" value={formatNaira(spent)} hint="Paid orders" />
        <Stat label="Average order" value={formatNaira(paid.length ? Math.round(spent / paid.length) : 0)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Orders" className="lg:col-span-2">
          {orders.length === 0 ? <Empty title="No orders yet" /> : (
            <ul className="divide-y divide-ad-line">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 hover:bg-ad-bg/50">
                    <span className="w-20 font-medium">{o.order_number}</span>
                    <span className="flex-1 text-sm text-ad-muted">{new Date(o.created_at).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium" })}</span>
                    <PaymentBadge s={o.payment_status} /><FulfilmentBadge s={o.fulfilment_status} />
                    <span className="w-28 text-right text-sm tabular-nums">{formatNaira(o.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <div className="space-y-4">
          <Card title="Contact">
            <p className="text-sm"><a href={`mailto:${p.email}`} className="text-ad-brand hover:underline">{p.email}</a></p>
            {p.phone && <p className="text-sm"><a href={`tel:${p.phone}`} className="hover:underline">{p.phone}</a></p>}
            <p className="mt-2">{p.role === "admin" ? <Badge tone="brand">Admin</Badge> : <Badge>Customer</Badge>}</p>
          </Card>
          <Card title="Saved addresses">
            {addresses.length === 0 ? <p className="text-sm text-ad-muted">None saved.</p> : (
              <ul className="space-y-3 text-sm">
                {addresses.map((a) => <li key={a.id}><span className="font-medium">{a.label ?? "Address"}</span>{a.is_default && " (default)"}<br />{a.address_line}, {a.city}, {a.state}</li>)}
              </ul>
            )}
          </Card>
          <Card title="Admin access" description="Admins can see every order and customer and change the store.">
            <RoleForm id={p.id} role={p.role === "admin" ? "admin" : "customer"} name={p.full_name ?? p.email} self={p.id === me.id} />
          </Card>
        </div>
      </div>
    </>
  );
}
