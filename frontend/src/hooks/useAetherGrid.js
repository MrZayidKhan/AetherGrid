import { useCallback, useEffect, useMemo, useState } from "react";
import { getReadContract, getSignerContract, ROLES, toEth } from "../lib/contract";

async function hydrateRec(contract, tokenId) {
  const rec = await contract.getRECDetails(tokenId);
  const listing = rec.listed ? await contract.listings(tokenId) : null;
  return {
    tokenId: Number(tokenId),
    owner: rec.owner,
    energyAmount: Number(rec.energyAmount),
    location: rec.location,
    timestamp: Number(rec.timestamp) * 1000,
    listed: Boolean(rec.listed),
    listing: listing && listing.active
      ? {
        seller: listing.seller,
        priceWei: listing.price,
        priceEth: toEth(listing.price),
        active: Boolean(listing.active)
      }
      : null
  };
}

export function useAetherGridRole(wallet) {
  const [role, setRole] = useState(ROLES.NONE);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!wallet) {
      setRole(ROLES.NONE);
      return;
    }
    setLoading(true);
    try {
      const contract = await getReadContract();
      const next = Number(await contract.roles(wallet));
      setRole(next);
    } finally {
      setLoading(false);
    }
  }, [wallet]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const registerProducer = useCallback(async () => {
    const contract = await getSignerContract();
    const tx = await contract.registerAsProducer();
    await tx.wait();
    await refresh();
  }, [refresh]);

  const registerBuyer = useCallback(async () => {
    const contract = await getSignerContract();
    const tx = await contract.registerAsBuyer();
    await tx.wait();
    await refresh();
  }, [refresh]);

  return { role, loading, refresh, registerProducer, registerBuyer };
}

export function useUserRecs(wallet) {
  const [recs, setRecs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!wallet) {
      setRecs([]);
      setError("");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const contract = await getReadContract();
      const tokenIds = await contract.fetchUserRECs(wallet);
      const hydrated = await Promise.all(tokenIds.map((id) => hydrateRec(contract, id)));
      hydrated.sort((a, b) => b.tokenId - a.tokenId);
      setRecs(hydrated);
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  }, [wallet]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { recs, loading, error, refresh };
}

export function useMarketplaceRecs() {
  const [recs, setRecs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const contract = await getReadContract();
      const tokenIds = await contract.fetchMarketplaceRECs();
      const hydrated = await Promise.all(tokenIds.map((id) => hydrateRec(contract, id)));
      hydrated.sort((a, b) => b.tokenId - a.tokenId);
      setRecs(hydrated.filter((rec) => rec.listing?.active));
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { recs, loading, error, refresh };
}

export function useAdminAnalytics(wallet) {
  const [stats, setStats] = useState({ totalMinted: 0, totalSold: 0, totalVolumeEth: "0" });
  const [users, setUsers] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const contract = await getReadContract();
      const [totalMinted, totalSold, totalVolumeTraded, allUsers, items] = await Promise.all([
        contract.totalMinted(),
        contract.totalSold(),
        contract.totalVolumeTraded(),
        contract.getAllUsers(),
        contract.getHistory()
      ]);

      const userCounts = await Promise.all(
        (allUsers || []).map(async (addr) => ({
          address: addr,
          count: Number(await contract.userRecCount(addr))
        }))
      );

      setStats({
        totalMinted: Number(totalMinted),
        totalSold: Number(totalSold),
        totalVolumeEth: toEth(totalVolumeTraded)
      });
      setUsers(userCounts.sort((a, b) => b.count - a.count));
      setHistory(
        (items || [])
          .map((it) => ({
            actionType: Number(it.actionType),
            tokenId: Number(it.tokenId),
            actor: it.actor,
            counterparty: it.counterparty,
            amount: it.amount,
            amountEth: toEth(it.amount),
            timestamp: Number(it.timestamp) * 1000
          }))
          .sort((a, b) => b.timestamp - a.timestamp)
      );
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!wallet) return;
    refresh();
  }, [wallet, refresh]);

  return { stats, users, history, loading, error, refresh };
}

