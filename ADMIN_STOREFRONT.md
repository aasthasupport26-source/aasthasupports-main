# Storefront Admin Controls

## Access

The admin login, admin-status check, and server-side admin JWT verification allow only `aastha.support.26@gmail.com`. The admin interface is available at `/admin/storefront` under **Banners & Sections**. Existing admin JWTs for other addresses are rejected by server verification.

## Local Section Banners

The admin banner picker uses local assets shipped in `public/banners/`. It maps each category to a local default and saves the selected local path plus alt text in `settings.storefront_management`. The image files themselves are not uploaded to Supabase.

| Section | Local image |
| --- | --- |
| Diwali Hamper | `/banners/section-diwali-hamper.jpg` |
| Rudraksha | `/banners/section-rudraksha.png` |
| Mala | `/banners/section-mala.png` |
| Bracelets | `/banners/section-bracelets.png` |
| Gemstones | `/banners/section-gemstones.png` |
| Yantra | `/banners/section-yantra.png` |

The picker currently allows choosing among these six local images. To add more choices, add the image under `public/banners/` and add it to the local banner options in `src/routes/admin.storefront.tsx`. The Online Pooja admin editor was removed; its public carousel continues to use the existing local `/banners/pooja_banner_*.png` files.

Run `database/migrations/20261208_local_storefront_banners.sql` against Supabase to remove the obsolete remote banner list and remote category image URLs from the existing settings record. It preserves product listing rules and any valid `/banners/section-*.png` category selections.

## Shopify Product Sections

Product data remains live from the Shopify Storefront API. The admin page can hide/show products, reorder products, and override section headings for a selected category. These rules are persisted with the storefront settings and applied to `/shop` and `/category/:slug` listings.

These controls only affect storefront presentation. Prices, inventory, product fields, variants, orders, and Shopify records remain controlled by Shopify. The current app uses a Storefront API connection and does not implement Shopify Admin API product/order mutations.

## Storage And Requirements

The feature uses the existing `public.settings` table defined in `database/schema.sql`; it does not add a table. The deployed Supabase database must have that table, and the server must have the existing Supabase service-role credentials configured. The storefront configuration contains local public image paths and product display rules only.

## Local Mock Admin

In this workspace's development server, the sign-in page includes **Use Local Mock Admin**. It uses the allowlisted admin email and tries the live read-only Shopify product catalog first, falling back to six demo products when Shopify is unavailable. Mock settings are kept in server memory and reset when the dev server restarts. The ignored `.env.development.local` enables this mode with `ADMIN_DEV_BYPASS=true`; production mode explicitly rejects the bypass.

## Verification

- `npm test -- --run`
- `npx tsc --noEmit --pretty false`
- `npm run build`

Banner image paths must resolve in the deployed site's public assets, and external image hosts must serve the image over HTTPS.
