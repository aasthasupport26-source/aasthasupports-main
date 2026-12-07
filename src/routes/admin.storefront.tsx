import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Edit, Loader2, Plus, Save, Trash2, Upload } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getShopifyProducts } from "@/lib/shopify.functions";
import {
  DEFAULT_STOREFRONT_CONFIG,
  getStorefrontConfig,
  saveStorefrontConfig,
  type ListingRule,
  type StorefrontConfig,
  uploadStorefrontBanner,
  deleteStorefrontBanner,
  type StorefrontSection,
} from "@/lib/storefront-management";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/storefront")({
  component: StorefrontManagementPage,
});

const CATEGORIES = [
  { slug: "all", name: "All products" },
  { slug: "rudraksha", name: "Rudraksha" },
  { slug: "gemstones", name: "Gemstones" },
  { slug: "mala", name: "Mala" },
  { slug: "bracelets", name: "Bracelets" },
  { slug: "yantra", name: "Yantra" },
  { slug: "diwali-hamper", name: "Diwali hampers" },
];

const SECTION_CATEGORIES = [
  { slug: "diwali-hamper", name: "Diwali Hamper" },
  { slug: "rudraksha", name: "Rudraksha" },
  { slug: "mala", name: "Mala" },
  { slug: "bracelets", name: "Bracelets" },
  { slug: "gemstones", name: "Gemstones" },
  { slug: "yantra", name: "Yantra" },
];

const LOCAL_BANNER_OPTIONS = Object.values(DEFAULT_STOREFRONT_CONFIG.categoryBanners);

type ProductRow = {
  handle: string;
  name: string;
  image: string;
  sectionName: string;
  visible: boolean;
};

const MOCK_PRODUCTS = [
  { slug: "demo-5-mukhi-rudraksha", name: "Demo 5 Mukhi Rudraksha", category: "rudraksha" },
  { slug: "demo-yellow-sapphire", name: "Demo Yellow Sapphire", category: "gemstones" },
  { slug: "demo-rudraksha-mala", name: "Demo Rudraksha Mala", category: "mala" },
  { slug: "demo-rudraksha-bracelet", name: "Demo Rudraksha Bracelet", category: "bracelets" },
  { slug: "demo-shree-yantra", name: "Demo Shree Yantra", category: "yantra" },
  { slug: "demo-festival-hamper", name: "Demo Festival Hamper", category: "diwali-hamper" },
];

function StorefrontManagementPage() {
  const { accessToken, customer } = useAuth();
  const getConfig = useServerFn(getStorefrontConfig);
  const fetchProducts = useServerFn(getShopifyProducts);
  const saveConfig = useServerFn(saveStorefrontConfig);
  const configRef = useRef<StorefrontConfig>(DEFAULT_STOREFRONT_CONFIG);
  const [categoryBanners, setCategoryBanners] = useState<StorefrontConfig["categoryBanners"]>({});
  const [bannerCategory, setBannerCategory] = useState(SECTION_CATEGORIES[0].slug);
  const [category, setCategory] = useState("all");
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [configLoading, setConfigLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sections, setSections] = useState<StorefrontSection[]>([]);
  const [sectionDraft, setSectionDraft] = useState<StorefrontSection | null>(null);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const uploadBanner = useServerFn(uploadStorefrontBanner);
  const deleteBanner = useServerFn(deleteStorefrontBanner);

  useEffect(() => {
    getConfig()
      .then((result) => {
        configRef.current = result;
        setCategoryBanners(result.categoryBanners || {});
      })
      .catch(() => toast.error("Could not load storefront settings"))
      .finally(() => setConfigLoading(false));
  }, [getConfig]);

  useEffect(() => {
    if (configLoading) return;
    let cancelled = false;
    setProductsLoading(true);
    fetchProducts({
      data: { category: category === "all" ? "all" : category, limit: 250 },
    })
      .then((result) => {
        if (cancelled) return;
        const existing = configRef.current.listingRules
          .filter((rule) => rule.category === category)
          .sort((left, right) => left.sortOrder - right.sortOrder);
        const existingByHandle = new Map(existing.map((rule) => [rule.handle, rule]));
        const products = result?.products || [];
        const productByHandle = new Map(products.map((product: any) => [product.slug, product]));
        const ordered = [
          ...existing.map((rule) => productByHandle.get(rule.handle)).filter(Boolean),
          ...products.filter((product: any) => !existingByHandle.has(product.slug)),
        ];
        setRows(
          ordered.map((product: any) => {
            const rule = existingByHandle.get(product.slug);
            return {
              handle: product.slug,
              name: product.name,
              image: product.image,
              sectionName: rule?.sectionName || "",
              visible: rule?.visible ?? true,
            };
          }),
        );
      })
      .catch(() => {
        if (cancelled) return;
        if (customer?.id === "mock-admin") {
          const mockProducts = MOCK_PRODUCTS.filter(
            (product) => category === "all" || product.category === category,
          );
          setRows(
            mockProducts.map((product) => {
              const rule = configRef.current.listingRules.find(
                (item) => item.category === category && item.handle === product.slug,
              );
              return {
                handle: product.slug,
                name: product.name,
                image: "",
                sectionName: rule?.sectionName || "",
                visible: rule?.visible ?? true,
              };
            }),
          );
        } else {
          toast.error("Could not load products from Shopify");
        }
      })
      .finally(() => {
        if (!cancelled) setProductsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [category, configLoading, customer?.id, fetchProducts]);

  const moveProduct = (index: number, direction: -1 | 1) => {
    setRows((current) => moveItem(current, index, direction));
  };

  const handleSave = async () => {
    if (!accessToken) {
      toast.error("Your admin session is no longer available. Sign in again.");
      return;
    }

    const categoryRules: ListingRule[] = rows.map((row, sortOrder) => ({
      category,
      handle: row.handle,
      sectionName: row.sectionName.trim(),
      visible: row.visible,
      sortOrder,
    }));
    const nextConfig: StorefrontConfig = {
      categoryBanners,
      sections,
      listingRules: [
        ...configRef.current.listingRules.filter((rule) => rule.category !== category),
        ...categoryRules,
      ],
    };

    setSaving(true);
    try {
      await saveConfig({ data: { ...nextConfig, accessToken } });
      configRef.current = nextConfig;
      toast.success("Storefront settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save storefront settings");
    } finally {
      setSaving(false);
    }
  };

  const selectedSection =
    SECTION_CATEGORIES.find((item) => item.slug === bannerCategory) ||
    sections.find((item) => item.slug === bannerCategory) || {
      slug: bannerCategory,
      name: bannerCategory,
    };
  const selectedCategoryBanner = categoryBanners[bannerCategory] ||
    DEFAULT_STOREFRONT_CONFIG.categoryBanners[bannerCategory] || {
      id: bannerCategory,
      src: "",
      alt: `${selectedSection.name} collection`,
    };
  const updateCategoryBanner = (patch: Partial<typeof selectedCategoryBanner>) => {
    setCategoryBanners((current) => ({
      ...current,
      [bannerCategory]: { ...selectedCategoryBanner, ...patch },
    }));
  };

  const saveSectionDraft = () => {
    if (!sectionDraft?.slug || !sectionDraft.name.trim()) {
      toast.error("Section name and slug are required");
      return;
    }
    const normalized: StorefrontSection = {
      ...sectionDraft,
      slug: sectionDraft.slug.toLowerCase().trim().replace(/[^a-z0-9-]+/g, "-"),
      name: sectionDraft.name.trim(),
    };
    setSections((current) => {
      const exists = current.some((item) => item.slug === normalized.slug);
      return exists
        ? current.map((item) => (item.slug === normalized.slug ? normalized : item))
        : [...current, normalized];
    });
    setSectionDraft(null);
  };

  const deleteSection = (slug: string) => {
    setSections((current) => current.filter((item) => item.slug !== slug));
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    setSections((current) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.length) return current;
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next.map((item, sortOrder) => ({ ...item, sortOrder }));
    });
  };

  const handleBannerUpload = async (file: File | undefined) => {
    if (!file || !accessToken) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Choose a JPG, PNG, or WebP image");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Banner image must be 5 MB or smaller");
      return;
    }
    setUploadingBanner(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const previousSrc = selectedCategoryBanner.src;
      const result = await uploadBanner({
        data: { accessToken, filename: file.name, mimeType: file.type as "image/jpeg" | "image/png" | "image/webp", base64 },
      });
      updateCategoryBanner({ src: result.src, id: bannerCategory });
      if (previousSrc.startsWith("https://") && previousSrc.includes("/storefront-banners/")) {
        try {
          await deleteBanner({ data: { accessToken, src: previousSrc } });
        } catch {
          // The new banner is already active; stale-object cleanup is best-effort.
        }
      }
      toast.success(previousSrc.startsWith("https://") ? "Banner replaced" : "Banner uploaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload banner");
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleBannerDelete = async () => {
    if (!accessToken) return;
    const src = selectedCategoryBanner.src;
    if (!src.startsWith("https://") || !src.includes("/storefront-banners/")) {
      toast.error("Choose an uploaded banner to delete");
      return;
    }
    if (!window.confirm("Delete this banner image?")) return;
    try {
      await deleteBanner({ data: { accessToken, src } });
      updateCategoryBanner({ src: "", id: bannerCategory });
      toast.success("Banner deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete banner");
    }
  };

  const removeUploadedBanner = async () => {
    if (!accessToken) return;
    const src = selectedCategoryBanner.src;
    if (!src.startsWith("https://") || !src.includes("/storefront-banners/")) {
      updateCategoryBanner({
        src: DEFAULT_STOREFRONT_CONFIG.categoryBanners[bannerCategory]?.src || "",
        alt: DEFAULT_STOREFRONT_CONFIG.categoryBanners[bannerCategory]?.alt || selectedCategoryBanner.alt,
      });
      toast.success("Restored the local banner image");
      return;
    }
    if (!confirm("Delete this uploaded banner image?")) return;
    try {
      await deleteBanner({ data: { accessToken, src } });
      updateCategoryBanner({
        src: DEFAULT_STOREFRONT_CONFIG.categoryBanners[bannerCategory]?.src || "",
        alt: DEFAULT_STOREFRONT_CONFIG.categoryBanners[bannerCategory]?.alt || selectedCategoryBanner.alt,
      });
      toast.success("Uploaded banner deleted and local fallback restored");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete banner image");
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-gold">Storefront</p>
          <h1 className="mt-2 font-display text-3xl text-maroon-deep">
            Banners & product sections
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Update image URLs and choose how Shopify products appear in storefront sections.
            {customer?.id === "mock-admin" &&
              " Demo catalog; changes last only for this dev server session."}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={configLoading || saving}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-maroon-deep px-4 py-2.5 text-sm font-medium text-cream transition hover:bg-maroon disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save changes
        </button>
      </header>

      <section className="space-y-4 border-t border-gold/20 pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-xl text-maroon-deep">Category section banners</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose a bundled local image for each navigation section.
            </p>
          </div>
          <label className="grid gap-1 text-xs font-semibold uppercase tracking-wide text-maroon-deep">
            Section
            <select
              value={bannerCategory}
              onChange={(event) => setBannerCategory(event.target.value)}
              className="min-w-52 rounded-md border border-gold/30 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal"
            >
              {SECTION_CATEGORIES.map((item) => (
                <option key={item.slug} value={item.slug}>{item.name}</option>
              ))}
              {sections.filter((item) => item.active).map((item) => (
                <option key={item.slug} value={item.slug}>{item.name}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid gap-4 border-y border-gold/20 py-4 sm:grid-cols-[minmax(180px,320px)_1fr] sm:items-center">
          <div className="aspect-[3/1] overflow-hidden rounded border border-gold/20 bg-cream">
            {selectedCategoryBanner.src ? (
              <img
                src={selectedCategoryBanner.src}
                alt={selectedCategoryBanner.alt}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No banner image
              </div>
            )}
          </div>
          <div className="grid gap-3">
            <select
              aria-label={`${selectedSection.name} banner image`}
              value={selectedCategoryBanner.src}
              onChange={(event) => {
                const selected = LOCAL_BANNER_OPTIONS.find(
                  (banner) => banner.src === event.target.value,
                );
                if (selected) updateCategoryBanner(selected);
                else updateCategoryBanner({ src: event.target.value });
              }}
              className="w-full rounded-md border border-gold/30 bg-white px-3 py-2 text-sm focus:border-gold focus:outline-none"
            >
              {LOCAL_BANNER_OPTIONS.map((banner) => (
                <option key={banner.id} value={banner.src}>{banner.alt}</option>
              ))}
              {!LOCAL_BANNER_OPTIONS.some((banner) => banner.src === selectedCategoryBanner.src) &&
                selectedCategoryBanner.src && <option value={selectedCategoryBanner.src}>Uploaded banner</option>}
            </select>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border border-gold/30 px-3 py-2 text-sm text-maroon-deep hover:bg-gold/10">
                {uploadingBanner ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {selectedCategoryBanner.src.startsWith("https://") ? "Replace uploaded banner" : "Upload JPG, PNG or WebP"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => handleBannerUpload(event.target.files?.[0])} />
              </label>
              {selectedCategoryBanner.src && (
                <button type="button" onClick={removeUploadedBanner} className="inline-flex items-center justify-center gap-2 rounded-md border border-red-200 px-3 py-2 text-sm text-red-700 hover:bg-red-50">
                  <Trash2 className="h-4 w-4" />
                  {selectedCategoryBanner.src.startsWith("https://") ? "Delete uploaded image" : "Reset to local image"}
                </button>
              )}
            </div>
            <input
              aria-label={`${selectedSection.name} banner alt text`}
              value={selectedCategoryBanner.alt}
              onChange={(event) => updateCategoryBanner({ alt: event.target.value })}
              placeholder="Accessible image description"
              className="w-full rounded-md border border-gold/30 bg-white px-3 py-2 text-sm focus:border-gold focus:outline-none"
            />
          </div>
        </div>
      </section>

      <section className="space-y-4 border-t border-gold/20 pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-xl text-maroon-deep">Shopify product sections</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Control visibility, order, and section heading. Prices, stock, and product details
              stay in Shopify.
            </p>
          </div>
          <label className="grid gap-1 text-xs font-semibold uppercase tracking-wide text-maroon-deep">
            Category
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="min-w-52 rounded-md border border-gold/30 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal"
            >
              {CATEGORIES.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="overflow-hidden rounded-md border border-gold/20 bg-white">
          {productsLoading || configLoading ? (
            <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin text-maroon" /> Loading Shopify products...
            </div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No Shopify products found for this category.
            </p>
          ) : (
            <div className="divide-y divide-gold/15">
              {rows.map((row, index) => (
                <div
                  key={row.handle}
                  className="grid gap-3 p-3 sm:grid-cols-[48px_minmax(160px,1fr)_minmax(160px,0.8fr)_auto] sm:items-center"
                >
                  {row.image ? (
                    <img
                      src={row.image}
                      alt=""
                      className="h-12 w-12 rounded border border-gold/20 object-cover"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded border border-gold/20 bg-cream" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-maroon-deep">{row.name}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground">{row.handle}</p>
                  </div>
                  <input
                    aria-label={`Section for ${row.name}`}
                    value={row.sectionName}
                    onChange={(event) =>
                      setRows((current) =>
                        current.map((item, i) =>
                          i === index ? { ...item, sectionName: event.target.value } : item,
                        ),
                      )
                    }
                    placeholder="Use Shopify category"
                    className="w-full rounded-md border border-gold/30 px-3 py-2 text-sm focus:border-gold focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-1">
                    <label className="mr-2 inline-flex items-center gap-2 whitespace-nowrap text-xs text-maroon-deep">
                      <input
                        type="checkbox"
                        checked={row.visible}
                        onChange={(event) =>
                          setRows((current) =>
                            current.map((item, i) =>
                              i === index ? { ...item, visible: event.target.checked } : item,
                            ),
                          )
                        }
                        className="h-4 w-4 accent-maroon"
                      />
                      Show
                    </label>
                    <IconButton
                      label={`Move ${row.name} up`}
                      disabled={index === 0}
                      onClick={() => moveProduct(index, -1)}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </IconButton>
                    <IconButton
                      label={`Move ${row.name} down`}
                      disabled={index === rows.length - 1}
                      onClick={() => moveProduct(index, 1)}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </IconButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4 border-t border-gold/20 pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-xl text-maroon-deep">Custom sections</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Create and manage custom sections for your storefront.
            </p>
          </div>
          <button
            onClick={() => setSectionDraft({ name: "", slug: "", tagline: "", active: true, sortOrder: sections.length })}
            className="inline-flex items-center gap-2 rounded-md bg-maroon-deep px-4 py-2.5 text-sm font-medium text-cream transition hover:bg-maroon"
          >
            <Plus className="h-4 w-4" />
            Add section
          </button>
        </div>

        <div className="divide-y divide-gold/15 rounded-md border border-gold/20 bg-white">
          {sections.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No custom sections found. Create a new section.
            </p>
          ) : (
            sections.map((section, index) => (
              <div key={section.slug} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <p className="text-sm font-medium text-maroon-deep">{section.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{section.slug}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setSectionDraft(section)}
                    className="inline-flex items-center gap-1 rounded-md bg-gold px-3 py-1.5 text-sm font-medium text-maroon-deep transition hover:bg-gold/90"
                  >
                    <Edit className="h-4 w-4" />
                    Edit
                  </button>
                  <button
                    onClick={() => deleteSection(section.slug)}
                    className="inline-flex items-center gap-1 rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </button>
                  <IconButton
                    label={`Move ${section.name} up`}
                    disabled={index === 0}
                    onClick={() => moveSection(index, -1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </IconButton>
                  <IconButton
                    label={`Move ${section.name} down`}
                    disabled={index === sections.length - 1}
                    onClick={() => moveSection(index, 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </IconButton>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {sectionDraft !== null && (
        <section className="rounded-md border border-gold/20 bg-white p-4">
          <h3 className="text-lg font-semibold text-maroon-deep">
            {sectionDraft.slug ? "Edit section" : "New section"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {sectionDraft.slug
              ? "Update the section details and save changes."
              : "Fill in the details for the new section."}
          </p>
          <div className="mt-4 grid gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-maroon-deep">
                Section name
              </label>
              <input
                type="text"
                value={sectionDraft.name}
                onChange={(e) => setSectionDraft((prev) => prev ? { ...prev, name: e.target.value } : prev)}
                className="w-full rounded-md border border-gold/30 bg-white px-3 py-2 text-sm focus:border-gold focus:outline-none"
                placeholder="Enter section name"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-maroon-deep">
                Section slug
              </label>
              <input
                type="text"
                value={sectionDraft.slug}
                onChange={(e) => setSectionDraft((prev) => prev ? { ...prev, slug: e.target.value } : prev)}
                className="w-full rounded-md border border-gold/30 bg-white px-3 py-2 text-sm focus:border-gold focus:outline-none"
                placeholder="Enter section slug"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-maroon-deep">
                Sort order
              </label>
              <input
                type="number"
                value={sectionDraft.sortOrder}
                onChange={(e) =>
                  setSectionDraft((prev) => prev ? { ...prev, sortOrder: Number(e.target.value) } : prev)
                }
                className="w-full rounded-md border border-gold/30 bg-white px-3 py-2 text-sm focus:border-gold focus:outline-none"
                placeholder="Enter sort order"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setSectionDraft(null)}
                className="inline-flex items-center justify-center rounded-md bg-muted px-4 py-2.5 text-sm font-medium text-muted-foreground transition hover:bg-muted/80"
              >
                Cancel
              </button>
              <button
                onClick={saveSectionDraft}
                className="inline-flex items-center justify-center rounded-md bg-maroon-deep px-4 py-2.5 text-sm font-medium text-cream transition hover:bg-maroon"
              >
                Save section
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-md border border-gold/30 text-maroon-deep hover:bg-gold/10 disabled:opacity-35"
    >
      {children}
    </button>
  );
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const nextIndex = index + direction;
  if (nextIndex < 0 || nextIndex >= items.length) return items;
  const next = [...items];
  [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
  return next;
}
