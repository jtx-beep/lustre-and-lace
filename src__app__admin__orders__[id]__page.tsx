import { notFound } from "next/navigation";
import Link from "next/link";
import { serviceDb, f } from "@/lib/db";
import { normaliseOrder } from "@/lib/data/orders";
import { formatNaira } from "@/lib/pricing";
import { Card, PageHeader } from "@/components/admin/ui";
import { FulfilmentBadge, PaymentBadge } from "@/components/admin/status";
import { OrderEditor } from "@/components/admin/OrderEditor";
import { PrintButton } from "@/components/admin/PrintButton";
import type { Order, OrderItem, Payment } from "@/lib/types";

export const metadata = { title: "Order" };

const dt = (s: string | null) => (s ? new Date(s).toLocaleString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" }) : null);

export default async function AdminOrder({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = serviceDb();
  const raw = await db.first<Order>("orders", [f.eq("id", id)]);
  if (!raw) notFound();
  const order = normaliseOrder(raw);
  const [items, payments] = await Promise.all([
    db.select<OrderItem>("order_items", { filters: [f.eq("order_id", id)] }).then((r) => r.rows),
    db.select<Payment>("payments", { filters: [f.eq("order_id", id)], order: [{ col: "created_at", ascending: false }] }).then((r) => r.rows),
  ]);
  const events: [string, string | null][] = [
    ["Placed", dt(order.created_at)],
    ["Paid", dt(order.paid_at)],
    ["Shipped", dt(order.shipped_at)],
    ["Delivered", dt(order.delivered_at)],
    ["Cancelled", dt(order.cancelled_at)],
  ];

  return (
    <>
      <div className="no-print">
        <PageHeader
          back={{ href: "/admin/orders", label: "Orders" }}
          title={`Order ${order.order_number}`}
          description={`Placed ${dt(order.created_at)}`}
          actions={<PrintButton />}
        />
        <div className="-mt-3 mb-6 flex flex-wrap gap-2">
          <PaymentBadge s={order.payment_status} />
          <FulfilmentBadge s={order.fulfilment_status} />
          {order.payment_reference.startsWith("SAMPLE-") ? <span className="text-xs text-ad-muted">Sample order from the demo seed</span> : order.payment_provider === "demo" ? <span className="text-xs text-ad-muted">Demo checkout: no payment was taken</span> : null}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title="Items" className="print-sheet">
            <p className="mb-3 hidden text-lg font-medium print:block">Packing slip: {order.order_number}</p>
            <ul className="divide-y divide-ad-line">
              {items.map((i) => (
                <li key={i.id} className="flex justify-between gap-4 py-2.5 text-sm">
                  <span>
                    <span className="font-medium">{i.product_name}</span>
                    {i.variant_name && <span className="text-ad-muted">, {i.variant_name}</span>}
                    <span className="text-ad-muted"> × {i.quantity}</span>
                    {i.product_id && <Link href={`/admin/products/${i.product_id}`} className="no-print ml-2 text-xs text-ad-brand hover:underline">Product</Link>}
                  </span>
                  <span className="tabular-nums">{formatNaira(Number(i.line_total))}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-ad-line pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-ad-muted">Subtotal</dt><dd className="tabular-nums">{formatNaira(order.subtotal)}</dd></div>
              {order.discount_total > 0 && <div className="flex justify-between"><dt className="text-ad-muted">Discount ({order.discount_code})</dt><dd className="tabular-nums">−{formatNaira(order.discount_total)}</dd></div>}
              <div className="flex justify-between"><dt className="text-ad-muted">Delivery ({order.delivery_method})</dt><dd className="tabular-nums">{formatNaira(order.shipping_fee)}</dd></div>
              <div className="flex justify-between font-medium"><dt>Total</dt><dd className="tabular-nums">{formatNaira(order.total)}</dd></div>
            </dl>
            <div className="mt-4 hidden text-sm print:block">
              <p className="font-medium">Ship to</p>
              <p>{order.full_name}, {order.phone}</p>
              <p>{order.address_line}, {order.city}, {order.state}</p>
              {order.delivery_instructions && <p>Notes: {order.delivery_instructions}</p>}
            </div>
          </Card>
          <Card title="Update order" className="no-print">
            <OrderEditor order={order} />
          </Card>
        </div>
        <div className="no-print space-y-4">
          <Card title="Customer">
            <p className="text-sm font-medium">{order.full_name}</p>
            <p className="text-sm"><a href={`mailto:${order.email}`} className="text-ad-brand hover:underline">{order.email}</a></p>
            <p className="text-sm"><a href={`tel:${order.phone}`} className="hover:underline">{order.phone}</a></p>
            <p className="mt-2 text-xs text-ad-muted">{order.user_id ? "Has an account" : "Guest checkout"}</p>
          </Card>
          <Card title={order.delivery_method === "pickup" ? "Store pickup" : "Delivery"}>
            {order.delivery_method !== "pickup" && <p className="text-sm">{order.address_line}<br />{order.city}, {order.state}</p>}
            <p className="mt-1 text-sm text-ad-muted">{order.delivery_method === "express" ? "Express" : order.delivery_method === "pickup" ? "Pickup" : "Standard"}{order.delivery_eta ? `, ${order.delivery_eta}` : ""}</p>
            {order.delivery_instructions && <p className="mt-2 rounded-lg bg-ad-bg p-2 text-sm">{order.delivery_instructions}</p>}
          </Card>
          <Card title="Payment">
            <p className="break-all text-xs text-ad-muted">Reference {order.payment_reference}</p>
            {payments.length === 0 ? (
              <p className="mt-2 text-sm text-ad-muted">No verified payment recorded.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {payments.map((p) => <li key={p.id}>{formatNaira(Number(p.amount))} via {p.channel ?? p.provider}, {p.status}, {dt(p.paid_at)}</li>)}
              </ul>
            )}
          </Card>
          <Card title="Timeline">
            <ol className="space-y-1.5 text-sm">
              {events.filter(([, t]) => t).map(([l, t]) => <li key={l} className="flex justify-between gap-3"><span>{l}</span><span className="text-ad-muted">{t}</span></li>)}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
