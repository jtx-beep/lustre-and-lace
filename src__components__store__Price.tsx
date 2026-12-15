import { formatNaira, type PriceInfo } from "@/lib/pricing";

/** Regular price, or sale price with the regular price struck through. Never shows savings that aren't real. */
export function Price({ price, from = false, size = "md" }: { price: PriceInfo; from?: boolean; size?: "md" | "lg" }) {
  const big = size === "lg";
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 ${big ? "text-2xl" : "text-[0.95rem]"}`}>
      {from && <span className="text-sm text-muted">From</span>}
      <span className={`font-medium tabular-nums ${price.onSale ? "text-sale" : ""}`}>{formatNaira(price.current)}</span>
      {price.onSale && (
        <>
          <span className={`tabular-nums text-muted line-through ${big ? "text-base" : "text-sm"}`}>
            <span className="sr-only">Was </span>
            {formatNaira(price.regular)}
          </span>
          {big && <span className="basis-full text-sm text-sale">You save {formatNaira(price.savingsAmount)} ({price.savingsPercent}%)</span>}
        </>
      )}
    </p>
  );
}
