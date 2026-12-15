import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { getViewableOrder } from "@/lib/data/orders";
import { getStoreSettings } from "@/lib/data/settings";
import { formatNaira } from "@/lib/pricing";
import { OrderTimeline, PAYMENT_LABEL, FULFILMENT_LABEL } from "@/components/store/order/OrderStatus";
import { ClearCart } from "@/components/store/order/ClearCart";
import { whatsappLink } from "@/components/store/WhatsAppButton";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

export default async function OrderPage({ params, searchParams }: PageProps<"/order/[number]">) {
  const { number } = await params;
  const sp = await searchParams;
  const token = typeof sp.t === "string" ? sp.t : null;
  const payment = typeof sp.payment === "string" ? sp.payment : null;
  const data = await getViewableOrder(decodeURIComponent(number), token);
  if (!data) notFound();
  const { order, items } = data;
  const { business } = await getStoreSettings();
  const paid = order.payment_status === "paid";
  const demo = order.payment_provider === "demo";
  const placed = new Date(order.created_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" });

  let headline = `Order ${order.order_number}`;
  let banner: React.ReactNode = null;
  if (paid && payment === "success") {
    headline = "Thank you, your order is confirmed";
    banner = <Banner icon={<CheckCircle2 className="size-5" />} tone="ok" title="Payment received">Bookmark this page to check your order any time. We’ll call or message {order.phone} when your unit ships.</Banner>;
  } else if (demo) {
    headline = "Demo order placed";
    banner = <Banner icon={<Clock className="size-5" />} tone="warn" title="No payment was taken">This store is in demo mode (Paystack isn’t configured), so the order is saved as unpaid for testing.</Banner>;
  } else if (order.payment_status === "failed" || payment === "failed") {
    banner = (
      <Banner icon={<XCircle className="size-5" />} tone="bad" title="Payment didn’t go through">
        Nothing was taken from your account. Your bag is still saved. <Link href="/checkout" className="underline underline-offset-4">Try checkout again</Link>.
      </Banner>
    );
  } else if (!paid) {
    banner = <Banner icon={<Clock className="size-5" />} tone="warn" title="Waiting for payment confirmation">If you’ve paid, refresh in a minute. Paystack confirms most payments within seconds.</Banner>;
  }

  return (
    <div className="container-x max-w-4xl pb-20 pt-8 sm:pt-12">
      {paid && payment === "success" && <ClearCart />}
      <p className="text-sm text-muted">Order {order.order_number}, placed {placed}</p>
      <h1 className="mt-2 font-heading text-4xl leading-tight sm:text-5xl">{headline}</h1>
      {banner && <div className="mt-6">{banner}</div>}

      <section className="mt-8 rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap justify-between gap-3 text-sm">
          <p>Payment: <span className="font-medium">{PAYMENT_LABEL[order.payment_status]}</span></p>
          <p>Status: <span className="font-medium">{FULFILMENT_LABEL[order.fulfilment_status]}</span></p>
        </div>
        <OrderTimeline order={order} />
        {order.tracking_number && (
          <p className="mt-5 text-sm">
            Tracking: <span className="font-medium">{order.tracking_number}</span>{order.carrier ? ` with ${order.carrier}` : ""}
          </p>
        )}
      </section>

      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_18rem]">
        <section aria-label="Items">
          <ul className="divide-y divide-line border-y border-line">
            {items.map((i) => (
              <li key={i.id} className="flex gap-4 py-4">
                <div className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-xl bg-surface-alt">
                  {i.image_url && <Image src={i.image_url} alt="" fill sizes="64px" quality={70} className="object-cover" />}
                </div>
                <div className="flex-1 text-sm">
                  <p className="font-medium">{i.product_name}</p>
                  {i.variant_name && <p className="text-muted">Length {i.variant_name}</p>}
                  <p className="text-muted">{i.quantity} × {formatNaira(i.unit_price)}</p>
                </div>
                <p className="text-sm tabular-nums">{formatNaira(i.line_total)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 text-[0.95rem]">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="tabular-nums">{formatNaira(order.subtotal)}</dd></div>
            {order.discount_total > 0 && <div className="flex justify-between text-sale"><dt>Discount{order.discount_code ? ` (${order.discount_code})` : ""}</dt><dd className="tabular-nums">−{formatNaira(order.discount_total)}</dd></div>}
            <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd className="tabular-nums">{order.shipping_fee === 0 ? "Free" : formatNaira(order.shipping_fee)}</dd></div>
            <div className="flex justify-between border-t border-line pt-3 text-lg font-medium"><dt>Total</dt><dd className="tabular-nums">{formatNaira(order.total)}</dd></div>
          </dl>
        </section>
        <aside className="space-y-6 text-sm">
          <div>
            <h2 className="mb-2 font-medium">{order.delivery_method === "pickup" ? "Store pickup" : "Delivering to"}</h2>
            <p>{order.full_name}</p>
            {order.delivery_method !== "pickup" && <p className="text-muted">{order.address_line}, {order.city}, {order.state}</p>}
            <p className="text-muted">{order.phone}</p>
            {order.delivery_eta && <p className="mt-2 text-muted">Estimated: {order.delivery_eta}</p>}
          </div>
          <div>
            <h2 className="mb-2 font-medium">Need help?</h2>
            {business.whatsapp && (
              <a href={whatsappLink(business.whatsapp, `Hello, I have a question about order ${order.order_number}.`)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                Message us on WhatsApp
              </a>
            )}
            <p className="mt-1 text-muted">Keep this page’s link to check your order later, or use <Link href="/track-order" className="underline underline-offset-4">Track order</Link>.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Banner({ icon, tone, title, children }: { icon: React.ReactNode; tone: "ok" | "warn" | "bad"; title: string; children: React.ReactNode }) {
  const color = tone === "ok" ? "border-[#2f6b4a]/40" : tone === "bad" ? "border-sale/50" : "border-accent/60";
  return (
    <div className={`flex gap-3 rounded-2xl border bg-surface px-4 py-3.5 ${color}`} role="status">
      <span className={tone === "bad" ? "text-sale" : tone === "ok" ? "text-[#2f6b4a]" : "text-accent"}>{icon}</span>
      <div className="text-sm">
        <p className="font-medium">{title}</p>
        <p className="mt-0.5 text-muted">{children}</p>
      </div>
    </div>
  );
}
