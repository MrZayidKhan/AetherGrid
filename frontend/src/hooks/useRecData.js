import { useMemo } from "react";

function normalizeAddress(value) {
  return String(value || "").toLowerCase();
}

export function fetchUserRECs(recs, wallet) {
  const normalizedWallet = normalizeAddress(wallet);
  if (!normalizedWallet) return [];
  return (recs || []).filter((rec) => normalizeAddress(rec.owner) === normalizedWallet);
}

export function fetchMarketplaceRECs(listings) {
  return (listings || []).filter((listing) => Boolean(listing?.active));
}

export function useUserRECs(recs, wallet) {
  return useMemo(() => fetchUserRECs(recs, wallet), [recs, wallet]);
}

export function useMarketplaceRECs(listings) {
  return useMemo(() => fetchMarketplaceRECs(listings), [listings]);
}
