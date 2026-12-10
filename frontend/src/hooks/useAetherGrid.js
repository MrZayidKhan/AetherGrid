import { useCallback, useEffect, useState } from "react";
import { Interface } from "ethers";
import { api } from "../lib/api";
import {
  AETHERGRID_ABI,
  formatContractError,
  getReadContract,
  getSignerContract,
  probeContractCompatibility,
  toEth,
  toWei
} from "../lib/contract";

function numeric(value) {
  return Number(value || 0);
}

function normalizeRec(rec) {
  return {
    tokenId: numeric(rec.tokenId ?? rec.id),
    id: numeric(rec.id ?? rec.tokenId),
    owner: rec.owner,
    mintedBy: rec.mintedBy || rec.owner,
    totalQuantityMWh: numeric(rec.totalQuantityMWh ?? rec.totalEnergy ?? rec.energy),
    availableQuantityMWh: numeric(rec.availableQuantityMWh ?? rec.availableEnergy ?? rec.energy),
    pricePerUnitWei: String(rec.pricePerUnitWei ?? rec.pricePerUnit ?? rec.price ?? 0),
    pricePerUnitEth: rec.pricePerUnitEth ?? toEth(rec.pricePerUnit ?? rec.price),
    sourceType: rec.sourceType || "renewable",
    location: rec.location || "Unspecified",
    plantName: rec.plantName || rec.plant || "Grid Node",
    meterId: rec.meterId || "",
    generationTimestamp: rec.generationTimestamp || null,
    mintedAt: rec.mintedAt || null,
    parentRecId: numeric(rec.parentRecId),
    currentStatus: rec.currentStatus || (rec.isListed ? "listed" : "active"),
    isListed: Boolean(rec.isListed),
    retirement: rec.retirement || null,
    purchaseHistory: rec.purchaseHistory || [],
    timeline: rec.timeline || []
  };
}

function sortByNewest(records) {
  return [...records].sort((a, b) => b.id - a.id);
}

async function readContractUserRecs(address) {
  const contract = getReadContract();
  const raw = await contract.fetchUserRECs(address);
  return sortByNewest((raw || []).map((rec) => normalizeRec({
    id: Number(rec.id),
    owner: rec.owner,
    mintedBy: rec.owner,
    totalQuantityMWh: Number(rec.totalEnergy ?? rec.energy),
    availableQuantityMWh: Number(rec.availableEnergy ?? rec.energy),
    pricePerUnitWei: String(rec.pricePerUnit ?? rec.price ?? 0n),
    pricePerUnitEth: toEth(rec.pricePerUnit ?? rec.price ?? 0n),
    sourceType: rec.sourceType,
    location: rec.location,
    plantName: rec.plant,
    generationTimestamp: Number(rec.timestamp ?? rec.mintedAt) * 1000,
    mintedAt: Number(rec.mintedAt) * 1000,
    parentRecId: Number(rec.parentRecId ?? 0),
    currentStatus: rec.isListed ? "listed" : "active",
    isListed: Boolean(rec.isListed)
  })));
}

async function readContractListings() {
  const contract = getReadContract();
  const raw = await contract.fetchListedRECs();
  return sortByNewest((raw || []).map((rec) => normalizeRec({
    id: Number(rec.id),
    owner: rec.owner,
    mintedBy: rec.owner,
    totalQuantityMWh: Number(rec.totalEnergy ?? rec.energy),
    availableQuantityMWh: Number(rec.availableEnergy ?? rec.energy),
    pricePerUnitWei: String(rec.pricePerUnit ?? rec.price ?? 0n),
    pricePerUnitEth: toEth(rec.pricePerUnit ?? rec.price ?? 0n),
    sourceType: rec.sourceType,
    location: rec.location,
    plantName: rec.plant,
    generationTimestamp: Number(rec.timestamp ?? rec.mintedAt) * 1000,
    mintedAt: Number(rec.mintedAt) * 1000,
    parentRecId: Number(rec.parentRecId ?? 0),
    currentStatus: "listed",
    isListed: true
  })));
}

function parseMintedRecId(receipt) {
  const iface = new Interface(AETHERGRID_ABI);
  for (const log of receipt.logs || []) {
    try {
      const parsed = iface.parseLog(log);
      if (parsed?.name === "REC_Minted") {
        return Number(parsed.args.recId);
      }
    } catch {
      continue;
    }
  }
  return null;
}

async function withBackendFallback(primary, fallback) {
  try {
    return await primary();
  } catch {
    return fallback();
  }
}

export function useUserPortfolio(address, sessionKey = 0) {
  const [portfolio, setPortfolio] = useState({
    wallet: address || "",
    stats: {
      totalRecsMinted: 0,
      totalEnergyGeneratedMWh: 0,
      activeListings: 0,
      soldCreditsMWh: 0,
      retiredCreditsMWh: 0,
      revenueEarnedEth: "0",
      revenueSpentEth: "0"
    },
    credits: [],
    groupedCredits: {
      active: [],
      listed: [],
      retired: []
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!address) {
      setPortfolio((prev) => ({ ...prev, wallet: "", credits: [] }));
      setError("");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const result = await withBackendFallback(
        async () => {
          const data = await api.portfolio(address);
          if (data.enabled === false) throw new Error("Registry is disabled.");
          return {
            wallet: data.wallet,
            stats: data.stats,
            credits: sortByNewest((data.credits || []).map(normalizeRec)),
            groupedCredits: {
              active: sortByNewest((data.groupedCredits?.active || []).map(normalizeRec)),
              listed: sortByNewest((data.groupedCredits?.listed || []).map(normalizeRec)),
              retired: sortByNewest((data.groupedCredits?.retired || []).map(normalizeRec))
            }
          };
        },
        async () => {
          const credits = await readContractUserRecs(address);
          return {
            wallet: address,
            stats: {
              totalRecsMinted: credits.length,
              totalEnergyGeneratedMWh: credits.reduce((sum, rec) => sum + rec.totalQuantityMWh, 0),
              activeListings: credits.filter((rec) => rec.currentStatus === "listed").length,
              soldCreditsMWh: 0,
              retiredCreditsMWh: 0,
              revenueEarnedEth: "0",
              revenueSpentEth: "0"
            },
            credits,
            groupedCredits: {
              active: credits.filter((rec) => rec.currentStatus === "active"),
              listed: credits.filter((rec) => rec.currentStatus === "listed"),
              retired: credits.filter((rec) => rec.currentStatus === "retired")
            }
          };
        }
      );
      setPortfolio(result);
    } catch (err) {
      setError(formatContractError(err));
      setPortfolio((prev) => ({ ...prev, credits: [] }));
    } finally {
      setLoading(false);
    }
  }, [address]);

  useEffect(() => {
    refresh();
  }, [refresh, sessionKey]);

  return { ...portfolio, loading, error, refresh };
}

export function useMarketplaceRECs(sessionKey = 0) {
  const [recs, setRecs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await withBackendFallback(
        async () => {
          const data = await api.listings();
          if (data.enabled === false) throw new Error("Registry is disabled.");
          return sortByNewest((data.listings || []).map(normalizeRec));
        },
        () => readContractListings()
      );
      setRecs(result);
    } catch (err) {
      setError(formatContractError(err));
      setRecs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, sessionKey]);

  return { recs, loading, error, refresh };
}

export function useAdminAnalytics(enabled, sessionKey = 0) {
  const [stats, setStats] = useState({
    totalRecsMinted: 0,
    totalEnergyGeneratedMWh: 0,
    activeListings: 0,
    soldCreditsMWh: 0,
    retiredCreditsMWh: 0,
    revenueEth: "0"
  });
  const [recs, setRecs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError("");
    try {
      const data = await api.analytics();
      setStats(data.stats || {});
      setRecs(sortByNewest((data.recs || []).map(normalizeRec)));
    } catch (err) {
      setError(formatContractError(err));
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    refresh();
  }, [refresh, sessionKey]);

  return { stats, recs, loading, error, refresh };
}

export function useContractCompatibility() {
  const [status, setStatus] = useState({ checking: true, ok: false, error: "" });

  const refresh = useCallback(async () => {
    setStatus({ checking: true, ok: false, error: "" });
    const result = await probeContractCompatibility();
    setStatus({ checking: false, ok: result.ok, error: result.error || "" });
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...status, refresh };
}

export async function validateMintDraft(payload) {
  try {
    return await api.validateMint(payload);
  } catch {
    return { duplicate: false, fingerprint: "" };
  }
}

export async function saveMintedRecMetadata(tokenId, payload) {
  try {
    return await api.saveRecMetadata(tokenId, payload);
  } catch {
    return { tokenId, stored: false };
  }
}

export async function retireREC(tokenId, payload) {
  return api.retireRec(tokenId, payload);
}

export async function mintREC({ energyAmountMWh, plantName, location, sourceType }) {
  const contract = await getSignerContract();
  const tx = await contract["mintREC(uint256,string,string,string)"](
    numeric(energyAmountMWh),
    plantName || "Grid Node",
    location,
    sourceType
  );
  const receipt = await tx.wait();
  return {
    txHash: receipt.hash,
    recId: parseMintedRecId(receipt)
  };
}

export async function listREC(recId, pricePerUnitEth) {
  const contract = await getSignerContract();
  const tx = await contract.listREC(recId, toWei(pricePerUnitEth));
  await tx.wait();
}

export async function buyREC(recId, amount, unitPriceWei) {
  const contract = await getSignerContract();
  try {
    const numericAmount = numeric(amount);
    if (numericAmount > 0) {
      const totalValue = BigInt(unitPriceWei) * BigInt(numericAmount);
      const tx = await contract["buyREC(uint256,uint256)"](recId, BigInt(numericAmount), { value: totalValue });
      await tx.wait();
      return;
    }
    const tx = await contract["buyREC(uint256)"](recId, { value: BigInt(unitPriceWei) });
    await tx.wait();
  } catch (error) {
    throw new Error(formatContractError(error));
  }
}
