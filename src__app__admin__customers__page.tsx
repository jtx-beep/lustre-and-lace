import Link from "next/link";
import { serviceDb } from "@/lib/db";
import { normaliseOrder } from "@/lib/data/orders";
import { formatNaira } from "@/lib/pricing";
import { Badge, Empty, PageHeader } from "@/components/admin/ui";
import type { Order, Profile } from "@/lib/types";

export const metadata = { title: "Customers" };

export default async function AdminCustomers({ searchParams }: PageProps<"/admin/customers">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const role = sp.role === "admin" ? "admin" : "";
  const db = serviceDb();
  const [profiles, orders] = await Promise.all([
    db.select<Profile>("profiles", { order: [{ col: "created_at", ascending: false }] }).then((r) => r.rows),
    db.select<Order>("orders", {}).then((r) => r.rows.map(normaliseOrder)),
  ]);
  let rows = profiles.map((p) => {
    const mine = orders.filter((o) => o.user_id === p.id);
    const paid = mine.filter((o) => o.payment_status === "paid");
    return { p, count: mine.length, spent: paid.reduce((s, o) => s + o.total, 0), last: mine.map((o) => o.created_at).sort().pop() };
  });
  if (q) rows = rows.filter((r) => [r.p.full_name, r.p.email, r.p.phone].join(" ").toLowerCase().includes(q));
  if (role) rows = rows.filter((r) => r.p.role === "admin");
  const guests = new Set(orders.filter((o) => !o.user_id).map((o) => o.email.toLowerCase())).size;

  return (
    <>
      <PageHeader title="Customers" description={`${profiles.length} accounts. ${guests} more people checked out as guests (see Orders).`} />
      <form className="mb-5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]" role="search">
        <label className="sr-only" htmlFor="cq">Search customers</label>
        <input id="cq" name="q" defaultValue={q} className="ad-input" placeholder="Name, email or phone" />
        <label className="sr-only" htmlFor="crole">Role</label>
        <select id="crole" name="role" defaultValue={role} className="ad-input sm:w-40"><option value="">Everyone</option><option value="admin">Admins only</option></select>
        <button className="ad-btn ad-btn-primary">Filter</button>
      </form>
      {rows.length === 0 ? <Empty title="No customers found" /> : (
        <ul className="ad-card divide-y divide-ad-line">
          {rows.map(({ p, count, spent, last }) => (
            <li key={p.id}>
              <Link href={`/admin/customers/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-ad-bg/50 sm:flex-nowrap">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.full_name ?? "No name"} {p.role === "admin" && <Badge tone="brand">Admin</Badge>}</span>
                  <span className="block truncate text-sm text-ad-muted">{p.email}</span>
                </span>
                <span className="text-sm text-ad-muted">{count} order{count === 1 ? "" : "s"}</span>
                <span className="w-28 text-right text-sm tabular-nums">{formatNaira(spent)}</span>
                <span className="hidden w-28 text-right text-xs text-ad-muted sm:block">{last ? `Last ${new Date(last).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short" })}` : `Joined ${new Date(p.created_at).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short" })}`}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
