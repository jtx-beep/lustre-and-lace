"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { Logo } from "./Logo";
import { useCart, useWishlist } from "./providers";

interface Props {
  storeName: string;
  logoUrl: string | null;
  categories: { name: string; slug: string }[];
  user: { name: string | null; isAdmin: boolean } | null;
  announcement: { text: string; link: string | null } | null;
}

const links = [
  { href: "/shop?sort=newest", label: "New in" },
  { href: "/shop?sale=1", label: "Offers" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader({ storeName, logoUrl, categories, user, announcement }: Props) {
  const { count, ready } = useCart();
  const wishlist = useWishlist();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
    setShopOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setSearchOpen(false);
        setShopOpen(false);
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [menuOpen]);

  return (
    <>
      {announcement && announcement.text && (
        <div className="bg-secondary text-on-secondary">
          <p className="container-x py-2 text-center text-[0.8rem] leading-snug sm:text-sm" data-preview="announcement">
            {announcement.link ? (
              <Link href={announcement.link} className="underline-offset-4 hover:underline">
                {announcement.text}
              </Link>
            ) : (
              announcement.text
            )}
          </p>
        </div>
      )}
      <header className="sticky top-0 z-50 border-b border-line bg-bg/95 backdrop-blur supports-[backdrop-filter]:bg-bg/85">
        <div className="container-x flex h-16 items-center gap-3 lg:h-[4.5rem]">
          <button className="-ml-2 grid size-11 place-items-center lg:hidden" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <Menu className="size-5" />
          </button>

          <Link href="/" className="mx-auto shrink-0 lg:mx-0" aria-label={`${storeName} home`}>
            <Logo name={storeName} logoUrl={logoUrl} />
          </Link>

          <nav className="ml-10 hidden items-center gap-1 lg:flex" aria-label="Main">
            <div className="relative" onMouseLeave={() => setShopOpen(false)}>
              <button
                className="flex h-11 items-center gap-1 rounded-full px-3 text-[0.95rem] hover:text-primary"
                aria-expanded={shopOpen}
                aria-haspopup="true"
                onClick={() => setShopOpen((v) => !v)}
                onMouseEnter={() => setShopOpen(true)}
              >
                Shop <ChevronDown className="size-4" aria-hidden />
              </button>
              {shopOpen && (
                <div className="absolute left-0 top-full w-[28rem] pt-2">
                  <div className="grid grid-cols-2 gap-x-6 gap-y-1 rounded-card border border-line bg-surface p-5 shadow-xl">
                    <Link href="/shop" className="col-span-2 mb-2 font-heading text-lg hover:text-primary">
                      Shop everything
                    </Link>
                    {categories.map((c) => (
                      <Link key={c.slug} href={`/shop/${c.slug}`} className="rounded-lg py-1.5 text-sm text-muted hover:text-ink">
                        {c.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="flex h-11 items-center rounded-full px-3 text-[0.95rem] hover:text-primary">
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center lg:gap-1">
            <button className="hidden size-11 place-items-center rounded-full hover:bg-surface-alt sm:grid" aria-label="Search" onClick={() => setSearchOpen((v) => !v)}>
              <Search className="size-5" />
            </button>
            <Link href={user ? (user.isAdmin ? "/admin" : "/account") : "/login"} className="hidden size-11 place-items-center rounded-full hover:bg-surface-alt sm:grid" aria-label={user ? "Your account" : "Sign in"}>
              <User className="size-5" />
            </Link>
            <Link href="/wishlist" className="relative hidden size-11 place-items-center rounded-full hover:bg-surface-alt sm:grid" aria-label={`Wishlist, ${wishlist.ids.length} items`}>
              <Heart className="size-5" />
              {wishlist.ids.length > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary" aria-hidden />}
            </Link>
            <Link href="/cart" className="relative -mr-2 grid size-11 place-items-center rounded-full hover:bg-surface-alt lg:mr-0" aria-label={`Bag, ${count} items`}>
              <ShoppingBag className="size-5" />
              {ready && count > 0 && (
                <span className="absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[0.7rem] font-semibold leading-5 text-on-primary">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-line bg-bg">
            <form
              className="container-x flex items-center gap-3 py-3"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                const q = new FormData(e.currentTarget).get("q")?.toString().trim();
                router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
              }}
            >
              <Search className="size-5 text-muted" aria-hidden />
              <label htmlFor="site-search" className="sr-only">Search products</label>
              <input ref={searchRef} id="site-search" name="q" placeholder="Search bone straight, 13x6 frontal, curly…" className="h-11 flex-1 bg-transparent text-base outline-none placeholder:text-muted" />
              <button type="button" onClick={() => setSearchOpen(false)} aria-label="Close search" className="grid size-10 place-items-center">
                <X className="size-5" />
              </button>
            </form>
          </div>
        )}
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-black/40" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-bg shadow-2xl" style={{ animation: "ll-rise 260ms var(--ease-soft) both" }}>
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <Logo name={storeName} logoUrl={logoUrl} />
              <button className="-mr-2 grid size-11 place-items-center" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
                <X className="size-5" />
              </button>
            </div>
            <form
              className="px-5 pt-4"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                const q = new FormData(e.currentTarget).get("q")?.toString().trim();
                router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
              }}
            >
              <label htmlFor="mobile-search" className="sr-only">Search products</label>
              <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-4">
                <Search className="size-4 text-muted" aria-hidden />
                <input id="mobile-search" name="q" placeholder="Search the shop" className="h-11 w-full bg-transparent outline-none" />
              </div>
            </form>
            <nav className="flex flex-col px-5 py-4" aria-label="Mobile">
              <Link href="/shop" className="py-3 font-heading text-2xl">Shop all</Link>
              <div className="mb-2 grid grid-cols-1 border-l border-line pl-4">
                {categories.map((c) => (
                  <Link key={c.slug} href={`/shop/${c.slug}`} className="py-2 text-muted">
                    {c.name}
                  </Link>
                ))}
              </div>
              {links.map((l) => (
                <Link key={l.href} href={l.href} className="py-3 font-heading text-2xl">
                  {l.label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto grid grid-cols-2 gap-2 border-t border-line p-5 text-sm">
              <Link href={user ? (user.isAdmin ? "/admin" : "/account") : "/login"} className="btn btn-outline">
                <User className="size-4" /> {user ? "Account" : "Sign in"}
              </Link>
              <Link href="/wishlist" className="btn btn-outline">
                <Heart className="size-4" /> Wishlist
              </Link>
              <Link href="/track-order" className="col-span-2 py-2 text-center text-muted underline-offset-4 hover:underline">
                Track an order
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
