import type { Metadata, Viewport } from "next";
import { fontVariables } from "./fonts";
import { getStoreSettings } from "@/lib/data/settings";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { business, branding } = await getStoreSettings();
  return {
    title: { default: `${business.store_name} | ${business.tagline}`, template: `%s | ${business.store_name}` },
    description: business.description,
    icons: branding.favicon_url ? { icon: branding.favicon_url } : { icon: "/favicon.svg" },
    // Demo store: keep it out of search engines until it is a real shop.
    robots: process.env.ALLOW_INDEXING === "true" ? undefined : { index: false, follow: false },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1E1511" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NG" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
