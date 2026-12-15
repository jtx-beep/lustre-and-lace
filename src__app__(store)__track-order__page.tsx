import type { Metadata } from "next";
import Link from "next/link";
import { TrackForm } from "@/components/store/order/TrackForm";

export const metadata: Metadata = { title: "Track your order" };

export default function TrackOrderPage() {
  return (
    <div className="container-x max-w-md pb-20 pt-10 sm:pt-14">
      <h1 className="font-heading text-4xl sm:text-5xl">Track your order</h1>
      <p className="mt-3 text-muted">Enter the order number from your confirmation and the email you used at checkout.</p>
      <div className="mt-8"><TrackForm /></div>
      <p className="mt-8 text-sm text-muted">Have an account? <Link href="/account" className="text-ink underline underline-offset-4">See all your orders</Link>.</p>
    </div>
  );
}
