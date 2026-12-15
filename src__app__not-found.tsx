import Link from "next/link";

// Shown for URLs outside every route group, so it can't use the storefront theme; it uses the Light palette.
export default function NotFound() {
  return (
    <div style={{ background: "#F7F1E8", color: "#2A1D16", minHeight: "100dvh" }} className="grid place-items-center px-6 text-center">
      <div>
        <p style={{ color: "#6E5F53" }} className="text-sm">Error 404</p>
        <h1 className="mt-3 font-heading text-4xl">We couldn’t find that page</h1>
        <Link href="/" style={{ background: "#B8925A", color: "#241811" }} className="mt-8 inline-flex min-h-11 items-center rounded-full px-6 font-medium">
          Back to Lustre &amp; Lace
        </Link>
      </div>
    </div>
  );
}
