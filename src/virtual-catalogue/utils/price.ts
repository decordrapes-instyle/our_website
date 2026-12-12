/**
 * Formats positive prices for B2B display cleanly in the virtual catalogue and PDFs.
 * Automatically returns null if price is missing, zero, or invalid so empty rates stay hidden.
 */
export function formatB2BPrice(
  price: number | undefined | null,
  currency = '₹'
): string | null {
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    return null;
  }
  const formatted = price.toLocaleString('en-IN', {
    maximumFractionDigits: price % 1 === 0 ? 0 : 2,
  });
  return `${currency || '₹'}${formatted}`;
}
