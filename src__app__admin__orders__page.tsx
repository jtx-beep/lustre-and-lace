import Link from "next/link";
import { serviceDb } from "@/lib/db";
import { normaliseOrder } from "@/lib/data/orders";
import { formatNaira } from "@/lib/pricing";
import { Empty, PageHeader } from "@/components/admin/ui";
import { FulfilmentBadge, PaymentBadge } from "@/components/admin/status";
import type { Order } from "@/lib/types";

export const metadata = { title: "Orders" };

const PAY = ["paid", "pending", "unpaid", "failed", "refunded"] as const;
const FUL = ["pending", "processing", "shipped", "delivered", "cancelled"] as const;
const PER = 25;

export default async function AdminOrders({ searchParams }: PageProps<"/admin/orders">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const pay = typeof sp.pay === "string" && (PAY as readonly string[]).includes(sp.pay) ? sp.pay : "";
  const ful = typeof sp.ful === "string" && (FUL as readonly string[]).includes(sp.ful) ? sp.ful : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const { rows } = await serviceDb().select<Order>("orders", { order: [{ col: "created_at", ascending: false }] });
  let orders = rows.map(normaliseOrder);
  if (q) orders = orders.filter((o) => [o.order_number, o.full_name, o.email, o.phone, o.payment_reference].join(" ").toLowerCase().includes(q));
  if (pay) orders = orders.filter((o) => o.payment_status === pay);
  if (ful) orders = orders.filter((o) => o.fulfilment_status === ful);
  const total = orders.length;
  const shown = orders.slice((page - 1) * PER, page * PER);
  const qs = (p: Record<string, string | number>) => {
    const u = new URLSearchParams();
    const all = { q, pay, ful, page, ...p };
    for (const [k, v] of Object.entries(all)) if (v && !(k === "page" && v === 1)) u.set(k, String(v));
    return u.size ? `?${u}` : "";
  };

  return (
    <>
      <PageHeader
        title="Orders"
        description={`${total} order${total === 1 ? "" : "s"}${q || pay || ful ? " match your filters" : ""}`}
        actions={<a href={`/admin/orders/export${qs({ page: 1 })}`} className="ad-btn ad-btn-outline">Export CSV</a>}
      />
      <form className="mb-5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]" role="search">
        <label className="sr-only" htmlFor="oq">Search orders</label>
        <input id="oq" name="q" defaultValue={q} className="ad-input" placeholder="Order number, name, email or phone" />
        <label className="sr-only" htmlFor="opay">Payment</label>
        <select id="opay" name="pay" defaultValue={pay} className="ad-input sm:w-44">
          <option value="">Any payment</option>
          {PAY.map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
        </select>
        <label className="sr-only" htmlFor="oful">Fulfilment</label>
        <select id="oful" name="ful" defaultValue={ful} className="ad-input sm:w-44">
          <option value="">Any fulfilment</option>
          {FUL.map((p) => <option key={p} value={p}>{p === "pending" ? "Unfulfilled" : p[0].toUpperCase() + p.slice(1)}</option>)}
        </select>
        <button className="ad-btn ad-btn-primary">Filter</button>
      </form>

      {shown.length === 0 ? (
        <Empty title="No orders found">Try a different search or clear the filters.</Empty>
      ) : (
        <div className="ad-card overflow-hidden">
          <table className="hidden w-full text-left text-sm md:table">
            <thead className="border-b border-ad-line bg-ad-bg/60 text-xs text-ad-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Order</th><th className="font-medium">Date</th><th className="font-medium">Customer</th>
                <th className="font-medium">Payment</th><th className="font-medium">Fulfilment</th><th className="px-4 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ad-line">
              {shown.map((o) => (
                <tr key={o.id} className="hover:bg-ad-bg/50">
                  <td className="px-4 py-3"><Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline">{o.order_number}</Link>{o.payment_reference.startsWith("SAMPLE-") ? <span className="ml-2 text-xs text-ad-muted">sample</span> : o.payment_provider === "demo" ? <span className="ml-2 text-xs text-ad-muted">demo, unpaid</span> : null}</td>
                  <td className="text-ad-muted">{new Date(o.created_at).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short" })}</td>
                  <td><span className="block max-w-[14rem] truncate">{o.full_name}</span><span className="block max-w-[14rem] truncate text-xs text-ad-muted">{o.state}</span></td>
                  <td><PaymentBadge s={o.payment_status} /></td>
                  <td><FulfilmentBadge s={o.fulfilment_status} /></td>
                  <td className="px-4 text-right tabular-nums">{formatNaira(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-ad-line md:hidden">
            {shown.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="block px-4 py-3">
                  <div className="flex justify-between gap-3"><span className="font-medium">{o.order_number}</span><span className="tabular-nums">{formatNaira(o.total)}</span></div>
                  <p className="truncate text-sm text-ad-muted">{o.full_name}, {o.state}</p>
                  <div className="mt-1.5 flex gap-1.5"><PaymentBadge s={o.payment_status} /><FulfilmentBadge s={o.fulfilment_status} /></div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {total > PER && (
        <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pagination">
          {page > 1 ? <Link className="ad-btn ad-btn-outline" href={`/admin/orders${qs({ page: page - 1 })}`}>Previous</Link> : <span />}
          <span className="text-ad-muted">Page {page} of {Math.ceil(total / PER)}</span>
          {page * PER < total ? <Link className="ad-btn ad-btn-outline" href={`/admin/orders${qs({ page: page + 1 })}`}>Next</Link> : <span />}
        </nav>
      )}
    </>
  );
}
