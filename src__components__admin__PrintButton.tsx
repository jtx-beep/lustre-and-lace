"use client";

export function PrintButton() {
  return <button type="button" onClick={() => window.print()} className="ad-btn ad-btn-outline">Print packing slip</button>;
}
