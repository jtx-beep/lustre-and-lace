import Link from "next/link";

export default function StoreNotFound() {
  return (
    <div className="container-x flex flex-col items-center py-24 text-center sm:py-32">
      <p className="text-sm text-muted">Error 404</p>
      <h1 className="mt-3 font-heading text-4xl sm:text-5xl">We couldn’t find that page</h1>
      <p className="mt-4 max-w-md text-muted">The link may be old, or the unit may have sold out and been retired. Try the shop or search for a texture.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/shop" className="btn btn-primary">Browse the shop</Link>
        <Link href="/" className="btn btn-outline">Back to home</Link>
      </div>
    </div>
  );
}
