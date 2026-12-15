import Link from "next/link";
import { serviceDb, f } from "@/lib/db";
import { CONTENT_KEYS, CONTENT_LABELS } from "@/lib/content";
import { Badge, PageHeader } from "@/components/admin/ui";
import type { DraftRow, WebsiteContentRow } from "@/lib/types";

export const metadata = { title: "Content" };

export default async function AdminContent() {
  const db = serviceDb();
  const [drafts, published] = await Promise.all([
    db.select<DraftRow>("drafts", { filters: [f.eq("scope", "content")] }).then((r) => r.rows),
    db.select<WebsiteContentRow>("website_content", {}).then((r) => r.rows),
  ]);
  return (
    <>
      <PageHeader title="Content" description="Words and pictures on the storefront pages. Save a draft, preview it, then publish when it’s ready." />
      <ul className="ad-card divide-y divide-ad-line">
        {CONTENT_KEYS.map((k) => {
          const d = drafts.find((x) => x.key === k);
          const p = published.find((x) => x.key === k);
          return (
            <li key={k}>
              <Link href={`/admin/content/${k}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3.5 hover:bg-ad-bg/50">
                <span className="min-w-0 flex-1 font-medium">{CONTENT_LABELS[k]}</span>
                {d && <Badge tone="info">Draft</Badge>}
                <span className="text-xs text-ad-muted">{p?.published_at ? `Published ${new Date(p.published_at).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short" })}` : "Starter content"}</span>
                <span className="text-sm text-ad-brand">Edit</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
