import { describe, expect, it } from "vitest";
import {
  applyListingRules,
  DEFAULT_STOREFRONT_CONFIG,
  StorefrontConfigSchema,
} from "../src/lib/storefront-management";

describe("storefront management", () => {
  it("maps all storefront sections to local banner assets", () => {
    expect(Object.keys(DEFAULT_STOREFRONT_CONFIG.categoryBanners)).toHaveLength(6);
    expect(
      Object.values(DEFAULT_STOREFRONT_CONFIG.categoryBanners).every((banner) =>
        banner.src.startsWith("/banners/section-"),
      ),
    ).toBe(true);
  });

  it("rejects remote banner URLs", () => {
    const result = StorefrontConfigSchema.safeParse({
      categoryBanners: {
        rudraksha: { id: "x", src: "https://cdn.example.com/banner.png", alt: "Banner" },
      },
      listingRules: [],
    });
    expect(result.success).toBe(false);
  });

  it("drops the legacy banner carousel field from older settings", () => {
    const result = StorefrontConfigSchema.parse({
      banners: [{ id: "old", src: "/banners/pooja_banner_1.png", alt: "Old banner" }],
      listingRules: [],
    });
    expect(result.categoryBanners).toEqual({});
    expect("banners" in result).toBe(false);

    const updated = StorefrontConfigSchema.parse({
      ...result,
      categoryBanners: {
        rudraksha: {
          id: "rudraksha-hero",
          src: "/banners/section-rudraksha.png",
          alt: "Rudraksha",
        },
      },
    });
    expect(updated.categoryBanners.rudraksha.src).toBe("/banners/section-rudraksha.png");
    expect(
      StorefrontConfigSchema.safeParse({
        categoryBanners: {
          "diwali-hamper": {
            id: "diwali-hamper",
            src: "/banners/section-diwali-hamper.jpg",
            alt: "Diwali Hamper",
          },
        },
        listingRules: [],
      }).success,
    ).toBe(true);
  });

  it("supports creating and validating custom sections", () => {
    const result = StorefrontConfigSchema.safeParse({
      categoryBanners: {},
      sections: [
        {
          slug: "new-arrivals",
          name: "New Arrivals",
          tagline: "Latest sacred items",
          sortOrder: 0,
          active: true,
        },
      ],
      listingRules: [],
    });
    expect(result.success).toBe(true);
  });

  it("orders products, hides disabled entries, and applies section overrides", () => {
    const products = [
      { slug: "first", name: "First" },
      { slug: "second", name: "Second" },
      { slug: "third", name: "Third" },
    ];
    const result = applyListingRules(
      products,
      [
        { category: "all", handle: "second", sectionName: "Featured", visible: true, sortOrder: 0 },
        { category: "all", handle: "first", sectionName: "", visible: false, sortOrder: 1 },
        { category: "all", handle: "third", sectionName: "", visible: true, sortOrder: 2 },
      ],
      "all",
    );
    expect(result.map((product) => product.slug)).toEqual(["second", "third"]);
    expect(result[0].adminSectionName).toBe("Featured");
  });
});
