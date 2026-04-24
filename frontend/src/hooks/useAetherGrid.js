import { useCallback, useEffect, useState } from "react";
import { BrowserProvider } from "ethers";
import { getReadContract, getSignerContract, probeContractCompatibility, toEth, toWei } from "../lib/contract";

function normalizeRec(rec) {
  return {
    id: Number(rec.id),
    owner: rec.owner,
    energy: Number(rec.energy),
    isListed: Boolean(rec.isListed),
    priceWei: rec.price,
    priceEth: toEth(rec.price),
    mintedAt: Number(rec.mintedAt) * 1000
  };
}

export function useUserRECs(address) {
  const [recs, setRecs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!address) {
      setRecs([]);
      setError("");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const contract = getReadContract();
      const raw = await contract.fetchUserRECs(address);
      console.log("fetchUserRECs raw:", raw);
      setRecs((raw || []).map(normalizeRec).sort((a, b) => b.id - a.id));
    } catch (err) {
      console.error("fetchUserRECs error:", err);
      if (String(err?.message || "").includes("could not decode result data")) {
        setError("Contract ABI mismatch detected. Redeploy the latest contract and update VITE_CONTRACT_ADDRESS before using the dashboard.");
      } else {
        setError(err?.message || String(err));
      }
      setRecs([]);
    } finally {
      setLoading(false);
    }
  }, [address]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { recs, loading, error, refresh };
}

export function useMarketplaceRECs() {
  const [recs, setRecs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const contract = getReadContract();
      const raw = await contract.fetchListedRECs();
      console.log("fetchListedRECs raw:", raw);
      setRecs((raw || []).map(normalizeRec).sort((a, b) => b.id - a.id));
    } catch (err) {
      console.error("fetchListedRECs error:", err);
      if (String(err?.message || "").includes("could not decode result data")) {
        setError("Contract ABI mismatch detected. Redeploy the latest contract and update VITE_CONTRACT_ADDRESS before using the marketplace.");
      } else {
        setError(err?.message || String(err));
      }
      setRecs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { recs, loading, error, refresh };
}

export function useAdminAnalytics(enabled) {
  const [stats, setStats] = useState({ totalMinted: 0, totalSold: 0, totalVolumeEth: "0" });
  const [userCounts, setUserCounts] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError("");
    try {
      const contract = getReadContract();
      const [totalMinted, totalSold, totalVolume, allIds] = await Promise.all([
        contract.totalMinted(),
        contract.totalSold(),
        contract.totalVolume(),
        contract.getAllRECIds()
      ]);

      const allRecs = await Promise.all((allIds || []).map((id) => contract.recs(id)));
      const normalized = allRecs.map(normalizeRec);
      const counts = Object.values(
        normalized.reduce((acc, rec) => {
          const key = rec.owner.toLowerCase();
          if (!acc[key]) acc[key] = { address: rec.owner, count: 0 };
          acc[key].count += 1;
          return acc;
        }, {})
      ).sort((a, b) => b.count - a.count);

      setStats({
        totalMinted: Number(totalMinted),
        totalSold: Number(totalSold),
        totalVolumeEth: toEth(totalVolume)
      });
      setUserCounts(counts);
      setHistory(normalized.sort((a, b) => b.mintedAt - a.mintedAt));
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { stats, userCounts, history, loading, error, refresh };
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

export async function mintREC(energy) {
  const contract = await getSignerContract();
  const tx = await contract.mintREC(energy);
  await tx.wait();
}

export async function listREC(recId, priceEth) {
  const contract = await getSignerContract();
  const tx = await contract.listREC(recId, toWei(priceEth));
  await tx.wait();
}

export async function buyREC(recId, priceWei) {
  const readContract = getReadContract();
  const listedRecs = await readContract.fetchListedRECs();
  const latest = (listedRecs || []).find((rec) => Number(rec.id) === Number(recId));

  if (!latest) {
    throw new Error(`REC #${recId} is no longer listed.`);
  }

  const latestPrice = latest.price;
  if (latestPrice !== priceWei) {
    throw new Error(`REC #${recId} price changed to ${toEth(latestPrice)} ETH. Refresh the marketplace and try again.`);
  }

  if (window.ethereum) {
    const provider = new BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const buyerAddress = (await signer.getAddress()).toLowerCase();
    if ((latest.owner || "").toLowerCase() === buyerAddress) {
      throw new Error("You cannot buy your own REC. Switch to a different wallet.");
    }
  }

  const contract = await getSignerContract();
  const tx = await contract.buyREC(recId, { value: priceWei });
  await tx.wait();
}
