import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import {
  ALLOWED_ADMIN_EMAIL,
  isDevelopmentAdminMockEnabled,
  verifyAdminToken,
} from "./admin-guard";

const settingKey = "storefront_management";

export const BannerSchema = z.object({
  id: z.string().min(1).max(80),
  src: z
    .string()
    .refine(
      (value) =>
        /^\/banners\/section-[a-z0-9-]+\.(?:png|jpe?g|webp)$/.test(value) ||
        /^https:\/\/[^\s]+\.supabase\.co\/storage\/v1\/object\/public\/storefront-banners\/[^\s]+$/.test(value),
      "Choose a local or uploaded banner image",
    ),
  alt: z.string().min(1).max(200),
});

export const ListingRuleSchema = z.object({
  category: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  handle: z.string().min(1).max(255),
  sectionName: z.string().max(120),
  visible: z.boolean(),
  sortOrder: z.number().int().min(0).max(10000),
});

export const SectionSchema = z.object({
  slug: z.string().min(1).max(80).regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(120),
  tagline: z.string().max(300).default(""),
  sortOrder: z.number().int().min(0).max(10000),
  active: z.boolean().default(true),
});

export const StorefrontConfigSchema = z.object({
  categoryBanners: z.record(z.string(), BannerSchema).default({}),
  sections: z.array(SectionSchema).max(100).default([]),
  listingRules: z.array(ListingRuleSchema).max(2000),
});

export type StorefrontConfig = z.infer<typeof StorefrontConfigSchema>;
export type ListingRule = z.infer<typeof ListingRuleSchema>;
export type StorefrontSection = z.infer<typeof SectionSchema>;

export function normalizeListingCategory(category: string): string {
  if (category === "gemstone") return "gemstones";
  if (category === "bracelet") return "bracelets";
  return category;
}

export const DEFAULT_STOREFRONT_CONFIG: StorefrontConfig = {
  categoryBanners: {
    "diwali-hamper": {
      id: "diwali-hamper",
      src: "/banners/section-diwali-hamper.jpg",
      alt: "Diwali Hamper collection",
    },
    rudraksha: {
      id: "rudraksha",
      src: "/banners/section-rudraksha.png",
      alt: "Rudraksha collection",
    },
    mala: { id: "mala", src: "/banners/section-mala.png", alt: "Mala collection" },
    bracelets: {
      id: "bracelets",
      src: "/banners/section-bracelets.png",
      alt: "Bracelets collection",
    },
    gemstones: {
      id: "gemstones",
      src: "/banners/section-gemstones.png",
      alt: "Gemstones collection",
    },
    yantra: { id: "yantra", src: "/banners/section-yantra.png", alt: "Yantra collection" },
  },
  sections: [],
  listingRules: [],
};

let mockStorefrontConfig: StorefrontConfig = DEFAULT_STOREFRONT_CONFIG;

export function applyListingRules<T extends { slug?: string }>(
  products: T[],
  rules: ListingRule[],
  category: string,
): Array<T & { adminSectionName?: string }> {
  const normalizedCategory = normalizeListingCategory(category);
  const categoryRules = rules
    .filter((rule) => rule.category === normalizedCategory)
    .sort((left, right) => left.sortOrder - right.sortOrder);
  if (categoryRules.length === 0) return products;

  const ruleByHandle = new Map(categoryRules.map((rule) => [rule.handle, rule]));
  const productOrder = new Map(categoryRules.map((rule, index) => [rule.handle, index]));

  return products
    .map((product, index) => ({ product, index, rule: ruleByHandle.get(product.slug || "") }))
    .filter(({ rule }) => rule?.visible !== false)
    .sort((left, right) => {
      const leftOrder = productOrder.get(left.product.slug || "") ?? Number.MAX_SAFE_INTEGER;
      const rightOrder = productOrder.get(right.product.slug || "") ?? Number.MAX_SAFE_INTEGER;
      return leftOrder - rightOrder || left.index - right.index;
    })
    .map(({ product, rule }) => ({
      ...product,
      ...(rule?.sectionName ? { adminSectionName: rule.sectionName } : {}),
    }));
}

export const getStorefrontConfig = createServerFn({ method: "GET" }).handler(async () => {
  if (isDevelopmentAdminMockEnabled()) return mockStorefrontConfig;

  const { supabaseAdmin } = await import("./auth/shopify-customer");
  const { data, error } = await (supabaseAdmin as any)
    .from("settings")
    .select("value")
    .eq("key", settingKey)
    .maybeSingle();

  if (error) throw new Error("Failed to load storefront configuration");
  if (!data?.value) return DEFAULT_STOREFRONT_CONFIG;

  try {
    const stored = JSON.parse(data.value);
    const storedBanners = Object.fromEntries(
      Object.entries(stored.categoryBanners || {}).filter(
        ([, banner]) => BannerSchema.safeParse(banner).success,
      ),
    );
    const storedSections = ((stored.sections || []) as unknown[]).filter((section) =>
      SectionSchema.safeParse(section).success,
    );
    return StorefrontConfigSchema.parse({
      categoryBanners: { ...DEFAULT_STOREFRONT_CONFIG.categoryBanners, ...storedBanners },
      sections: storedSections,
      listingRules: stored.listingRules || [],
    });
  } catch {
    throw new Error("Stored storefront configuration is invalid");
  }
});

export const saveStorefrontConfig = createServerFn({ method: "POST" })
  .validator(
    StorefrontConfigSchema.extend({
      accessToken: z.string().min(1),
    }),
  )
  .handler(async ({ data }) => {
    const request = getRequest();
    const { checkRateLimit } = await import("./rate-limit");
    const rateCheck = await checkRateLimit(request, "admin");
    if (!rateCheck.allowed) {
      throw new Error(`Too many requests. Try again in ${rateCheck.retryAfter} seconds.`);
    }

    const { validateCSRF } = await import("./csrf-protection");
    validateCSRF(request);
    const admin = await verifyAdminToken(data.accessToken);
    if (admin.email.toLowerCase() !== ALLOWED_ADMIN_EMAIL) throw new Error("Unauthorized");

    const config: StorefrontConfig = {
      categoryBanners: data.categoryBanners,
      sections: data.sections,
      listingRules: data.listingRules,
    };
    if (isDevelopmentAdminMockEnabled()) {
      mockStorefrontConfig = config;
      return { success: true };
    }

    const { supabaseAdmin } = await import("./auth/shopify-customer");
    const { error } = await (supabaseAdmin as any).from("settings").upsert(
      {
        key: settingKey,
        value: JSON.stringify(config),
        description: "Storefront banners and Shopify product listing controls",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    );
    if (error) throw new Error("Failed to save storefront configuration");

    return { success: true };
  });

export const uploadStorefrontBanner = createServerFn({ method: "POST" })
  .validator(z.object({
    accessToken: z.string().min(1),
    filename: z.string().min(1).max(255),
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    base64: z.string().min(1).max(8_000_000),
  }))
  .handler(async ({ data }) => {
    const admin = await verifyAdminToken(data.accessToken);
    if (admin.email.toLowerCase() !== ALLOWED_ADMIN_EMAIL) throw new Error("Unauthorized");

    const request = getRequest();
    const { checkRateLimit } = await import("./rate-limit");
    const rateCheck = await checkRateLimit(request, "admin");
    if (!rateCheck.allowed) throw new Error(`Too many requests. Try again in ${rateCheck.retryAfter} seconds.`);

    const { validateCSRF } = await import("./csrf-protection");
    validateCSRF(request);

    const { supabaseAdmin } = await import("./auth/shopify-customer");
    await supabaseAdmin.storage.createBucket("storefront-banners", { public: true }).catch(() => undefined);

    const extension = data.mimeType === "image/png" ? "png" : data.mimeType === "image/webp" ? "webp" : "jpg";
    const safeName = data.filename
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9.-]/g, "-")
      .replace(/-+/g, "-")
      .toLowerCase()
      .replace(/\.[^.]+$/, "") || "banner";
    const objectPath = `${Date.now()}-${safeName}.${extension}`;
    const bytes = Uint8Array.from(atob(data.base64), (character) => character.charCodeAt(0));

    const { error } = await supabaseAdmin.storage
      .from("storefront-banners")
      .upload(objectPath, bytes, {
        contentType: data.mimeType,
        cacheControl: "3600",
        upsert: false,
      });
    if (error) throw new Error("Could not upload banner image");

    const { data: publicData } = supabaseAdmin.storage
      .from("storefront-banners")
      .getPublicUrl(objectPath);
    return { src: publicData.publicUrl };
  });

export const deleteStorefrontBanner = createServerFn({ method: "POST" })
  .validator(z.object({
    accessToken: z.string().min(1),
    src: z.string().url(),
  }))
  .handler(async ({ data }) => {
    const admin = await verifyAdminToken(data.accessToken);
    if (admin.email.toLowerCase() !== ALLOWED_ADMIN_EMAIL) throw new Error("Unauthorized");

    const marker = "/storage/v1/object/public/storefront-banners/";
    const markerIndex = data.src.indexOf(marker);
    if (markerIndex < 0) throw new Error("Only uploaded banner images can be deleted");

    const objectPath = decodeURIComponent(data.src.slice(markerIndex + marker.length));
    if (!objectPath || objectPath.includes("/") === false && objectPath.includes("\\")) {
      throw new Error("Invalid uploaded banner path");
    }

    const { checkRateLimit } = await import("./rate-limit");
    const rateCheck = await checkRateLimit(getRequest(), "admin");
    if (!rateCheck.allowed) throw new Error(`Too many requests. Try again in ${rateCheck.retryAfter} seconds.`);

    const { validateCSRF } = await import("./csrf-protection");
    validateCSRF(getRequest());

    const { supabaseAdmin } = await import("./auth/shopify-customer");
    const { error } = await supabaseAdmin.storage
      .from("storefront-banners")
      .remove([objectPath]);
    if (error) throw new Error("Could not delete banner image");
    return { success: true };
  });
