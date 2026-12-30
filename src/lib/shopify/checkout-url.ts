export function addProfileNameToCheckoutUrl(
  checkoutUrl: string,
  profile: { firstName?: string; lastName?: string },
): string {
  const checkout = new URL(checkoutUrl);
  const firstName = profile.firstName?.trim();
  const lastName = profile.lastName?.trim();

  if (firstName) {
    checkout.searchParams.set("checkout[shipping_address][first_name]", firstName);
  }
  if (lastName) {
    checkout.searchParams.set("checkout[shipping_address][last_name]", lastName);
  }
  if (!checkout.searchParams.has("_fd")) {
    checkout.searchParams.set("_fd", "0");
  }

  return checkout.toString();
}
