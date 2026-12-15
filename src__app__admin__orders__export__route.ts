import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { serviceDb } from "@/lib/db";
import { normaliseOrder } from "@/lib/data/orders";
import type { Order } from "@/lib/types";

// Admin-only CSV export. Cells are quoted and formula-like values are neutralised (CSV injection).
const cell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "Not authorised" }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").toLowerCase();
  let orders = (await serviceDb().select<Order>("orders", { order: [{ col: "created_at", ascending: false }] })).rows.map(normaliseOrder);
  if (q) orders = orders.filter((o) => [o.order_number, o.full_name, o.email, o.phone].join(" ").toLowerCase().includes(q));
  if (sp.get("pay")) orders = orders.filter((o) => o.payment_status === sp.get("pay"));
  if (sp.get("ful")) orders = orders.filter((o) => o.fulfilment_status === sp.get("ful"));
  const cols: (keyof Order)[] = ["order_number", "created_at", "full_name", "email", "phone", "state", "city", "delivery_method", "subtotal", "discount_total", "shipping_fee", "total", "discount_code", "payment_status", "payment_provider", "fulfilment_status", "tracking_number"];
  const csv = [cols.join(","), ...orders.map((o) => cols.map((c) => cell(o[c])).join(","))].join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="orders-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
