"use client";

import Link from "next/link";

export default function StoreError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-x flex flex-col items-center py-24 text-center sm:py-32">
      <h1 className="font-heading text-4xl sm:text-5xl">Something went wrong on our side</h1>
      <p className="mt-4 max-w-md text-muted">The page didn’t load. Try again, and if it keeps happening, message us on WhatsApp.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button onClick={reset} className="btn btn-primary">Try again</button>
        <Link href="/" className="btn btn-outline">Back to home</Link>
      </div>
    </div>
  );
}
