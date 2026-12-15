import { Badge, type Tone } from "./ui";
import type { Order } from "@/lib/types";

const PAY: Record<Order["payment_status"], [string, Tone]> = {
  paid: ["Paid", "ok"],
  pending: ["Awaiting payment", "warn"],
  unpaid: ["Unpaid", "neutral"],
  failed: ["Failed", "bad"],
  refunded: ["Refunded", "info"],
};
const FUL: Record<Order["fulfilment_status"], [string, Tone]> = {
  pending: ["Unfulfilled", "warn"],
  processing: ["Processing", "info"],
  shipped: ["Shipped", "brand"],
  delivered: ["Delivered", "ok"],
  cancelled: ["Cancelled", "neutral"],
};

export const PaymentBadge = ({ s }: { s: Order["payment_status"] }) => <Badge tone={PAY[s][1]}>{PAY[s][0]}</Badge>;
export const FulfilmentBadge = ({ s }: { s: Order["fulfilment_status"] }) => <Badge tone={FUL[s][1]}>{FUL[s][0]}</Badge>;
