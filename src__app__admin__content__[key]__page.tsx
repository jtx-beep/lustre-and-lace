import Link from "next/link";
import { notFound } from "next/navigation";
import { getStorefrontTheme } from "@/lib/data/theme";
import { THEME_NAMES } from "@/lib/themes/definitions";
import { CONTENT_KEYS, CONTENT_LABELS, DEFAULT_CONTENT, type ContentKey } from "@/lib/content";
import { getContentForEditing } from "@/lib/data/settings";
import { PageHeader } from "@/components/admin/ui";
import { ContentEditor } from "@/components/admin/ContentEditor";

export const metadata = { title: "Edit content" };

const PREVIEW: Record<ContentKey, string | null> = {
  home: "/", about: "/about", contact: "/contact", faq: "/faq", footer: "/",
  policy_shipping: "/shipping", policy_returns: "/returns", policy_privacy: "/privacy", policy_terms: "/terms",
};

export default async function EditContent({ params }: PageProps<"/admin/content/[key]">) {
  const { key } = await params;
  if (!CONTENT_KEYS.includes(key as ContentKey)) notFound();
  const k = key as ContentKey;
  const [c, live] = await Promise.all([getContentForEditing(k), k === "home" ? getStorefrontTheme() : Promise.resolve(null)]);
  const seasonalHero = live?.config.hero.enabled ? live : null;
  return (
    <>
      <PageHeader back={{ href: "/admin/content", label: "Content" }} title={CONTENT_LABELS[k]} />
      {k === "home" && (
        <p className="mb-4 rounded-lg bg-[#fbf3e3] px-4 py-3 text-sm text-[#5e4614]">
          {seasonalHero
            ? <>The {THEME_NAMES[seasonalHero.key]} theme is live and shows its own hero picture and words. Changes to the hero here appear again when it ends. </>
            : <>Seasonal themes can show their own hero picture and words while they’re live. </>}
          <Link href={`/admin/themes/${seasonalHero?.key ?? "christmas"}`} className="font-medium underline underline-offset-2">Edit seasonal heroes in Themes</Link>
        </p>
      )}
      <ContentEditor
        contentKey={k}
        initial={JSON.parse(JSON.stringify(c.data))}
        template={JSON.parse(JSON.stringify(DEFAULT_CONTENT[k]))}
        hasDraft={c.hasDraft}
        previewPath={PREVIEW[k]}
        publishedAt={c.publishedAt}
      />
    </>
  );
}
