import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Admin-only login - bypasses Shopify, checks Supabase directly.
 * Requires a bcrypt `password_hash` column on the users table.
 */
export const adminLogin = createServerFn({ method: "POST" })
  .validator(z.object({ email: z.string().email(), password: z.string() }))
  .handler(async ({ data }) => {
    const { ALLOWED_ADMIN_EMAIL, isAllowedAdminEmail, signAdminToken } = await import("./admin-guard");
    if (!isAllowedAdminEmail(data.email)) throw new Error("Invalid admin credentials");

    const { loginShopifyCustomer, syncShopifyCustomerToSupabase } = await import("./auth/shopify-customer");
    const result = await loginShopifyCustomer(data.email, data.password);
    await syncShopifyCustomerToSupabase(result.customer);

    const { token, expiresAt } = await signAdminToken(ALLOWED_ADMIN_EMAIL);
    return {
      customer: {
        id: "admin-" + ALLOWED_ADMIN_EMAIL,
        email: ALLOWED_ADMIN_EMAIL,
        firstName: result.customer.firstName || "Aastha",
        lastName: result.customer.lastName || "Support",
        phone: result.customer.phone,
        displayName: "Aastha Support Admin",
      },
      accessToken: token,
      expiresAt,
      isAdmin: true,
    };
  });
