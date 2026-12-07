import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { ALLOWED_ADMIN_EMAIL, verifyAdminToken } from "./admin-guard";

const settingsKey = "site_configuration";

export const DEFAULT_SITE_SETTINGS = {
  announcement: "✦ AUTHENTIC · VERIFIED ORIGIN · ENERGISED BY VEDIC PANDITS ✦",
  supportPhone: "+91 82876 70827",
};

export const SiteSettingsSchema = z.object({
  announcement: z.string().max(160),
  supportPhone: z
    .string()
    .min(7)
    .max(24)
    .regex(/^[+0-9(). -]+$/),
});

export type SiteSettings = z.infer<typeof SiteSettingsSchema>;

export const getSiteSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("./auth/shopify-customer");
  const { data, error } = await (supabaseAdmin as any)
    .from("settings")
    .select("value")
    .eq("key", settingsKey)
    .maybeSingle();

  if (error) throw new Error("Failed to load site settings");
  if (!data?.value) return DEFAULT_SITE_SETTINGS;

  try {
    return SiteSettingsSchema.parse(JSON.parse(data.value));
  } catch {
    throw new Error("Stored site settings are invalid");
  }
});

export const saveSiteSettings = createServerFn({ method: "POST" })
  .validator(
    SiteSettingsSchema.extend({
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

    const settings = SiteSettingsSchema.parse({
      announcement: data.announcement.trim(),
      supportPhone: data.supportPhone.trim(),
    });
    const { supabaseAdmin } = await import("./auth/shopify-customer");
    const { error } = await (supabaseAdmin as any).from("settings").upsert(
      {
        key: settingsKey,
        value: JSON.stringify(settings),
        description: "Public announcement and customer support phone",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    );

    if (error) throw new Error("Failed to save site settings");
    return settings;
  });
