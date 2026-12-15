import type { Order } from "@/lib/types";

const STEPS = ["Order placed", "Payment confirmed", "Being prepared", "Shipped", "Delivered"] as const;

export function orderStepIndex(o: Order): number {
  if (o.fulfilment_status === "delivered") return 4;
  if (o.fulfilment_status === "shipped") return 3;
  if (o.fulfilment_status === "processing") return 2;
  if (o.payment_status === "paid") return 1;
  return 0;
}

export const PAYMENT_LABEL: Record<Order["payment_status"], string> = {
  unpaid: "Unpaid",
  pending: "Awaiting payment",
  paid: "Paid",
  failed: "Payment failed",
  refunded: "Refunded",
};

export const FULFILMENT_LABEL: Record<Order["fulfilment_status"], string> = {
  pending: "Not yet processed",
  processing: "Being prepared",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function OrderTimeline({ order }: { order: Order }) {
  if (order.fulfilment_status === "cancelled") {
    return <p className="rounded-2xl bg-surface-alt px-4 py-3 text-sm">This order was cancelled{order.payment_status === "refunded" ? " and refunded" : ""}.</p>;
  }
  const at = orderStepIndex(order);
  return (
    <ol className="grid grid-cols-5 gap-1.5" aria-label="Order progress">
      {STEPS.map((s, i) => (
        <li key={s} className="text-center" aria-current={i === at ? "step" : undefined}>
          <span className={`block h-1.5 rounded-full ${i <= at ? "bg-primary" : "bg-line"}`} />
          <span className={`mt-2 block text-[0.7rem] leading-tight sm:text-xs ${i <= at ? "text-ink" : "text-muted"}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}
