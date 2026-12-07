import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getUserWithAdminStatus } from "./auth/shopify-customer";

/**
 * Check if user is admin
 */
export const checkIsAdmin = createServerFn({ method: "POST" })
  .validator(z.object({ email: z.string().email() }))
  .handler(async ({ data }) => {
    const { isAllowedAdminEmail } = await import("./admin-guard");
    if (!isAllowedAdminEmail(data.email)) return { isAdmin: false };
    const user = await getUserWithAdminStatus(data.email);
    return { isAdmin: user?.is_admin || false };
  });

export const revokeAdminTokenFn = createServerFn({ method: "POST" })
  .validator(z.object({ token: z.string() }))
  .handler(async ({ data }) => {
    const { revokeAdminToken } = await import("./admin-guard");
    await revokeAdminToken(data.token);
    return { success: true };
  });
