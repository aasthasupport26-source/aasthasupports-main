import { useState, useEffect } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Search, ShoppingBag, User, Menu, X, Phone } from "lucide-react";
import { Logo } from "./Logo";
import { MegaDropdown } from "@/components/MegaDropdown";
import { categories } from "@/data/catalog";
import { useCart } from "@/contexts/CartContext";
import { SearchModal } from "@/components/SearchModal";
import { useServerFn } from "@tanstack/react-start";
import { DEFAULT_SITE_SETTINGS, getSiteSettings } from "@/lib/site-settings.functions";

export function Header() {
  const [siteSettings, setSiteSettings] = useState(DEFAULT_SITE_SETTINGS);
  const loadSiteSettings = useServerFn(getSiteSettings);
  const [ui, setUi] = useState({
    openSlug: null as string | null,
    mobileOpen: false,
    searchOpen: false,
  });
  const { count } = useCart();
  const location = useLocation();

  // Automatically close mega-dropdown and mobile menu on any navigation
  useEffect(() => {
    setUi((prev) => ({ ...prev, openSlug: null, mobileOpen: false }));
  }, [location.pathname, location.search]);

  useEffect(() => {
    loadSiteSettings()
      .then(setSiteSettings)
      .catch(() => undefined);
  }, [loadSiteSettings]);

  return (
    <header className="sticky top-0 z-50">
      {/* Announcement bar */}
      <div className="bg-maroon-deep text-gold-soft text-xs tracking-widest overflow-hidden">
        <div className="container mx-auto px-4 py-2 flex items-center justify-between gap-3">
          <span className="hidden sm:inline truncate">{siteSettings.announcement}</span>
          <span className="sm:hidden truncate">{siteSettings.announcement}</span>
          <div className="flex items-center gap-4">
            <Link to="/track-order" className="hidden sm:inline hover:text-gold transition">
              Track Order
            </Link>
            <Link to="/shop" className="hidden sm:inline hover:text-gold transition">
              Shop All
            </Link>
            <a
              href={`tel:${siteSettings.supportPhone.replace(/[^+\d]/g, "")}`}
              className="flex items-center gap-1.5 hover:text-gold transition"
            >
              <Phone className="w-3 h-3" /> {siteSettings.supportPhone}
            </a>
          </div>
        </div>
      </div>

      {/* Main nav */}
      <div
        className="bg-royal border-b border-gold/30 shadow-royal relative"
        onMouseLeave={() => setUi((prev) => ({ ...prev, openSlug: null }))}
      >
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between lg:justify-center h-20 relative gap-4">
            <button
              className="lg:hidden relative z-10 p-2.5 text-cream hover:text-gold transition"
              onClick={() => setUi((prev) => ({ ...prev, mobileOpen: !prev.mobileOpen }))}
              aria-label="Menu"
              aria-expanded={ui.mobileOpen}
            >
              {ui.mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div className="absolute left-1/2 -translate-x-1/2 lg:left-0 lg:translate-x-0 z-10 flex-shrink-0">
              <Logo compact className="sm:hidden" />
              <Logo className="hidden max-w-[130px] sm:inline-flex sm:max-w-none" />
            </div>

            {/* Desktop nav - centered */}
            <nav className="hidden lg:flex items-center gap-1 xl:gap-2">
              {categories
                .filter((cat) => cat.slug !== "online-pooja")
                .map((cat) => (
                  <div
                    key={cat.slug}
                    className="relative h-full flex items-center cursor-pointer"
                    onMouseEnter={() => setUi((prev) => ({ ...prev, openSlug: cat.slug }))}
                  >
                    <Link
                      to="/category/$slug"
                      params={{ slug: cat.slug }}
                      onClick={() => setUi((prev) => ({ ...prev, openSlug: null }))}
                      className={`px-2.5 xl:px-3 py-2.5 text-[12px] xl:text-[13px] tracking-widest uppercase hover:text-gold transition-colors font-medium relative whitespace-nowrap flex items-center gap-1.5 ${
                        cat.slug === "diwali-hamper" ? "text-gold font-bold" : "text-cream/95"
                      }`}
                    >
                      <span>{cat.name}</span>
                      {cat.slug === "diwali-hamper" && (
                        <span className="text-[11px] animate-pulse">🪔</span>
                      )}
                      {ui.openSlug === cat.slug && (
                        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-gold" />
                      )}
                    </Link>
                  </div>
                ))}
            </nav>

            <div className="relative z-10 lg:absolute lg:right-0 flex items-center gap-0 sm:gap-3 flex-shrink-0">
              <button
                onClick={() => setUi((prev) => ({ ...prev, searchOpen: !prev.searchOpen }))}
                className="p-2.5 text-cream hover:text-gold transition"
                aria-label="Search"
              >
                <Search className="w-5 h-5" />
              </button>
              <Link
                to="/account"
                className="p-2.5 text-cream hover:text-gold transition"
                aria-label="Account"
              >
                <User className="w-5 h-5" />
              </Link>
              <Link
                to="/cart"
                search={{ cleared: undefined }}
                className="p-2.5 text-cream hover:text-gold transition relative"
                aria-label="Cart"
              >
                <ShoppingBag className="w-5 h-5" />
                <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 bg-gold text-maroon-deep text-[10px] rounded-full flex items-center justify-center font-bold">
                  {count}
                </span>
              </Link>
            </div>
          </div>
        </div>

        {/* Mega dropdown */}
        {ui.openSlug && (
          <MegaDropdown
            cat={categories.find((c) => c.slug === ui.openSlug)!}
            onClose={() => setUi((prev) => ({ ...prev, openSlug: null }))}
          />
        )}
      </div>

      {/* Search Modal (live results) */}
      <SearchModal
        open={ui.searchOpen}
        onClose={() => setUi((prev) => ({ ...prev, searchOpen: false }))}
      />

      {/* Mobile menu */}
      {ui.mobileOpen && (
        <div className="lg:hidden bg-cream border-t border-gold/30 shadow-xl">
          <nav className="container mx-auto px-4 py-4 flex flex-col">
            {categories
              .filter((cat) => cat.slug !== "online-pooja")
              .map((cat) => (
                <Link
                  key={cat.slug}
                  to="/category/$slug"
                  params={{ slug: cat.slug }}
                  onClick={() => setUi((prev) => ({ ...prev, mobileOpen: false }))}
                  className="py-3 border-b border-gold/20 text-maroon-deep tracking-wider uppercase text-sm font-medium hover:text-gold min-h-[44px] flex items-center justify-between"
                >
                  <span
                    className={
                      cat.slug === "diwali-hamper"
                        ? "text-maroon font-bold flex items-center gap-1.5"
                        : ""
                    }
                  >
                    {cat.slug === "diwali-hamper" && <span>🪔</span>}
                    {cat.name}
                  </span>
                  {cat.slug === "diwali-hamper" && (
                    <span className="text-[10px] bg-gold/20 text-maroon font-bold px-2 py-0.5 rounded border border-gold/30">
                      Festive Special
                    </span>
                  )}
                </Link>
              ))}
            <Link
              to="/shop"
              onClick={() => setUi((prev) => ({ ...prev, mobileOpen: false }))}
              className="py-3 border-b border-gold/20 text-maroon-deep tracking-wider uppercase text-sm font-medium hover:text-gold min-h-[44px] flex items-center"
            >
              Shop All
            </Link>
            <Link
              to="/track-order"
              onClick={() => setUi((prev) => ({ ...prev, mobileOpen: false }))}
              className="py-3 border-b border-gold/20 text-maroon-deep tracking-wider uppercase text-sm font-medium hover:text-gold min-h-[44px] flex items-center"
            >
              Track Order
            </Link>
            <Link
              to="/about"
              onClick={() => setUi((prev) => ({ ...prev, mobileOpen: false }))}
              className="py-3 border-b border-gold/20 text-maroon-deep tracking-wider uppercase text-sm font-medium hover:text-gold min-h-[44px] flex items-center"
            >
              About
            </Link>
            <Link
              to="/faq"
              onClick={() => setUi((prev) => ({ ...prev, mobileOpen: false }))}
              className="py-3 border-b border-gold/20 text-maroon-deep tracking-wider uppercase text-sm font-medium hover:text-gold min-h-[44px] flex items-center"
            >
              FAQ
            </Link>
            <Link
              to="/returns-policy"
              onClick={() => setUi((prev) => ({ ...prev, mobileOpen: false }))}
              className="py-3 border-b border-gold/20 text-maroon-deep tracking-wider uppercase text-sm font-medium hover:text-gold min-h-[44px] flex items-center"
            >
              Returns & Policy
            </Link>
            <Link
              to="/contact"
              onClick={() => setUi((prev) => ({ ...prev, mobileOpen: false }))}
              className="py-3 text-maroon-deep tracking-wider uppercase text-sm font-medium hover:text-gold min-h-[44px] flex items-center"
            >
              Contact
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
