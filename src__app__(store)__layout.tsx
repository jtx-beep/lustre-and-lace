import { getStoreSettings, getContent } from "@/lib/data/settings";
import { listCategories } from "@/lib/data/catalog";
import { getSessionUser } from "@/lib/auth/session";
import { resolveStorefrontTheme } from "@/lib/data/preview";
import { isContentPreview } from "@/lib/data/content-preview";
import { themeCssVars } from "@/lib/themes/css";
import { dataBackend } from "@/lib/db";
import { StoreProviders } from "@/components/store/providers";
import { SiteHeader } from "@/components/store/SiteHeader";
import { SiteFooter } from "@/components/store/SiteFooter";
import { WhatsAppButton } from "@/components/store/WhatsAppButton";
import { ThemeDecorations } from "@/components/store/ThemeDecorations";
import { PreviewBridge } from "@/components/store/PreviewBridge";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [settings, categories, user, footer, theme, contentPreview] = await Promise.all([
    getStoreSettings(),
    listCategories(),
    getSessionUser(),
    getContent("footer"),
    resolveStorefrontTheme(),
    isContentPreview(),
  ]);
  const { business, branding } = settings;
  // A live campaign theme's announcement replaces the everyday one; campaign settings never overwrite branding.
  const announcement =
    theme.config.announcement.enabled && theme.config.announcement.text
      ? theme.config.announcement
      : branding.announcement.enabled
        ? branding.announcement
        : null;

  return (
    <div data-store-theme={theme.key} style={themeCssVars(theme.config) as React.CSSProperties} className="relative">
      <a href="#main" className="sr-only z-[90] rounded bg-ink px-4 py-2 text-bg focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <StoreProviders signedIn={!!user}>
        {(theme.preview || contentPreview) && (
          <div className="no-print bg-[#1f1915] py-1.5 text-center text-xs text-white">
            Admin preview: {[theme.preview?.label, contentPreview && "unpublished content drafts"].filter(Boolean).join(" with ")}. Visitors still see the published site.
          </div>
        )}
        <SiteHeader
          storeName={business.store_name}
          logoUrl={theme.key === "dark" || theme.key === "black_friday" ? branding.logo_dark_url ?? branding.logo_url : branding.logo_url}
          categories={categories.map((c) => ({ name: c.name, slug: c.slug }))}
          user={user ? { name: user.fullName, isAdmin: user.role === "admin" } : null}
          announcement={announcement ? { text: announcement.text, link: announcement.link } : null}
        />
        {theme.config.decorations && <ThemeDecorations themeKey={theme.key} placement="page" />}
        <main id="main" className="relative flex-1">{children}</main>
        <SiteFooter
          business={business}
          logoUrl={branding.logo_dark_url ?? branding.logo_url}
          categories={categories.map((c) => ({ name: c.name, slug: c.slug }))}
          blurb={footer.blurb}
          note={footer.note}
          demoMode={dataBackend() === "demo"}
        />
        <WhatsAppButton number={business.whatsapp} storeName={business.store_name} />
        {(theme.preview || contentPreview) && <PreviewBridge />}
      </StoreProviders>
    </div>
  );
}
