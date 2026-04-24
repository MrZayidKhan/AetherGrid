import { useCallback, useEffect, useState } from "react";
import { formatContractError, getReadContract, getSignerContract, probeContractCompatibility, toEth, toWei } from "../lib/contract";

function normalizeRec(rec) {
  return {
    id: Number(rec.id),
    owner: rec.owner,
    energy: Number(rec.energy),
    totalEnergy: Number(rec.totalEnergy ?? rec.energy),
    availableEnergy: Number(rec.availableEnergy ?? rec.energy),
    isListed: Boolean(rec.isListed),
    priceWei: rec.price,
    priceEth: toEth(rec.price),
    pricePerUnitWei: rec.pricePerUnit ?? rec.price,
    pricePerUnitEth: toEth(rec.pricePerUnit ?? rec.price),
    mintedAt: Number(rec.mintedAt) * 1000,
    timestamp: Number(rec.timestamp ?? rec.mintedAt) * 1000,
    plant: rec.plant || "Grid Node",
    location: rec.location || "Unspecified",
    sourceType: rec.sourceType || "renewable",
    parentRecId: Number(rec.parentRecId ?? 0)
  };
}

function sortByIdDesc(records) {
  return records.sort((a, b) => b.id - a.id);
}

function buildUserMetrics(users, currentOwnership, fractionalSales) {
  const soldByUser = new Map();
  const boughtByUser = new Map();

  for (const sale of fractionalSales) {
    const seller = sale.seller.toLowerCase();
    const buyer = sale.buyer.toLowerCase();
    const sold = soldByUser.get(seller) || { transactions: 0, energy: 0, valueWei: 0n };
    sold.transactions += 1;
    sold.energy += sale.amount;
    sold.valueWei += sale.totalPriceWei;
    soldByUser.set(seller, sold);

    const bought = boughtByUser.get(buyer) || { transactions: 0, energy: 0, valueWei: 0n };
    bought.transactions += 1;
    bought.energy += sale.amount;
    bought.valueWei += sale.totalPriceWei;
    boughtByUser.set(buyer, bought);
  }

  return users.map((address) => {
    const key = address.toLowerCase();
    const holdings = currentOwnership.get(key) || [];
    const sold = soldByUser.get(key) || { transactions: 0, energy: 0, valueWei: 0n };
    const bought = boughtByUser.get(key) || { transactions: 0, energy: 0, valueWei: 0n };
    return {
      address,
      recCount: holdings.length,
      energyOwned: holdings.reduce((sum, rec) => sum + rec.availableEnergy, 0),
      totalBought: bought.energy,
      totalSold: sold.energy,
      buyTransactions: bought.transactions,
      sellTransactions: sold.transactions,
      valueBoughtEth: toEth(bought.valueWei),
      valueSoldEth: toEth(sold.valueWei),
      holdings
    };
  }).sort((a, b) => b.energyOwned - a.energyOwned || b.recCount - a.recCount);
}

function buildUserHistories(users, mintedEvents, listedEvents, soldEvents, fractionalSales) {
  const histories = new Map(users.map((address) => [address.toLowerCase(), []]));

  for (const entry of mintedEvents) {
    const key = entry.owner.toLowerCase();
    if (!histories.has(key)) continue;
    histories.get(key).push({
      type: "mint",
      recId: entry.recId,
      timestamp: entry.timestamp,
      description: `Minted REC #${entry.recId} (${entry.energy} MWh)`
    });
  }

  for (const entry of listedEvents) {
    const key = entry.owner.toLowerCase();
    if (!histories.has(key)) continue;
    histories.get(key).push({
      type: "list",
      recId: entry.recId,
      timestamp: entry.timestamp,
      description: `Listed REC #${entry.recId} at ${entry.priceEth} ETH per credit`
    });
  }

  for (const entry of soldEvents) {
    const sellerKey = entry.seller.toLowerCase();
    const buyerKey = entry.buyer.toLowerCase();
    if (histories.has(sellerKey)) {
      histories.get(sellerKey).push({
        type: "sell",
        recId: entry.recId,
        timestamp: entry.timestamp,
        description: `Sold REC #${entry.recId} to ${entry.buyer.slice(0, 6)}... for ${entry.totalPriceEth} ETH`
      });
    }
    if (histories.has(buyerKey)) {
      const amount = fractionalSales.find((sale) => sale.sourceRecId === entry.recId && sale.buyer.toLowerCase() === buyerKey && sale.timestamp === entry.timestamp)?.amount;
      histories.get(buyerKey).push({
        type: "buy",
        recId: entry.recId,
        timestamp: entry.timestamp,
        description: `Bought ${amount || "a"} credits from REC #${entry.recId} for ${entry.totalPriceEth} ETH`
      });
    }
  }

  for (const [key, items] of histories.entries()) {
    histories.set(key, items.sort((a, b) => b.timestamp - a.timestamp));
  }

  return histories;
}

async function queryEvents(contract, eventName) {
  const logs = await contract.queryFilter(contract.filters[eventName](), 0, "latest");
  return logs;
}

export function useUserRECs(address, sessionKey = 0) {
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
      setRecs(sortByIdDesc((raw || []).map(normalizeRec)));
    } catch (err) {
      setError(formatContractError(err));
      setRecs([]);
    } finally {
      setLoading(false);
    }
  }, [address]);

  useEffect(() => {
    refresh();
  }, [refresh, sessionKey]);

  return { recs, loading, error, refresh };
}

export function useMarketplaceRECs(sessionKey = 0) {
  const [recs, setRecs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const contract = getReadContract();
      const raw = await contract.fetchListedRECs();
      setRecs(sortByIdDesc((raw || []).map(normalizeRec)));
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
    totalMinted: 0,
    totalTransactions: 0,
    totalVolumeEth: "0",
    totalEnergyTraded: 0
  });
  const [userMetrics, setUserMetrics] = useState([]);
  const [userHistories, setUserHistories] = useState(new Map());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError("");
    try {
      const contract = getReadContract();
      const [
        totalMinted,
        totalTransactions,
        totalVolume,
        totalEnergyTraded,
        users,
        mintLogs,
        listLogs,
        saleLogs,
        fractionalLogs
      ] = await Promise.all([
        contract.totalMinted(),
        contract.totalTransactions(),
        contract.totalVolume(),
        contract.totalEnergyTraded(),
        contract.fetchKnownUsers(),
        queryEvents(contract, "REC_Minted"),
        queryEvents(contract, "REC_Listed"),
        queryEvents(contract, "REC_Sold"),
        queryEvents(contract, "REC_FractionSold")
      ]);

      const uniqueUsers = [...new Map((users || []).map((value) => [value.toLowerCase(), value])).values()];
      const ownershipEntries = await Promise.all(uniqueUsers.map(async (value) => {
        const raw = await contract.fetchUserRECs(value);
        return [value.toLowerCase(), (raw || []).map(normalizeRec)];
      }));
      const currentOwnership = new Map(ownershipEntries);

      const mintedEvents = mintLogs.map((log) => ({
        recId: Number(log.args.recId),
        owner: log.args.owner,
        energy: Number(log.args.energy),
        timestamp: Number(log.args.mintedAt) * 1000
      }));

      const listedBlocks = await Promise.all(listLogs.map((log) => log.getBlock()));
      const normalizedListedEvents = listLogs.map((log, index) => ({
        recId: Number(log.args.recId),
        owner: log.args.owner,
        priceEth: toEth(log.args.price),
        timestamp: Number(listedBlocks[index].timestamp) * 1000
      }));

      const soldBlocks = await Promise.all(saleLogs.map((log) => log.getBlock()));
      const soldEvents = saleLogs.map((log, index) => ({
        recId: Number(log.args.recId),
        seller: log.args.seller,
        buyer: log.args.buyer,
        totalPriceEth: toEth(log.args.price),
        timestamp: Number(soldBlocks[index].timestamp) * 1000
      }));

      const fractionalBlocks = await Promise.all(fractionalLogs.map((log) => log.getBlock()));
      const fractionalSales = fractionalLogs.map((log, index) => ({
        sourceRecId: Number(log.args.sourceRecId),
        buyerRecId: Number(log.args.buyerRecId),
        seller: log.args.seller,
        buyer: log.args.buyer,
        amount: Number(log.args.amount),
        pricePerUnitEth: toEth(log.args.pricePerUnit),
        totalPriceEth: toEth(log.args.totalPrice),
        totalPriceWei: log.args.totalPrice,
        timestamp: Number(fractionalBlocks[index].timestamp) * 1000
      }));

      setStats({
        totalMinted: Number(totalMinted),
        totalTransactions: Number(totalTransactions),
        totalVolumeEth: toEth(totalVolume),
        totalEnergyTraded: Number(totalEnergyTraded)
      });

      const metrics = buildUserMetrics(uniqueUsers, currentOwnership, fractionalSales);
      setUserMetrics(metrics);
      setUserHistories(buildUserHistories(uniqueUsers, mintedEvents, normalizedListedEvents, soldEvents, fractionalSales));
    } catch (err) {
      setError(formatContractError(err));
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    refresh();
  }, [refresh, sessionKey]);

  return { stats, userMetrics, userHistories, loading, error, refresh };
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

export async function mintREC({ energy, plant, location, sourceType }) {
  const contract = await getSignerContract();
  const normalizedEnergy = Number(energy);
  const hasMetadata = plant || location || sourceType;
  const tx = hasMetadata
    ? await contract["mintREC(uint256,string,string,string)"](
        normalizedEnergy,
        plant || "Grid Node",
        location || "Unspecified",
        sourceType || "renewable"
      )
    : await contract["mintREC(uint256)"](normalizedEnergy);
  await tx.wait();
}

export async function listREC(recId, pricePerUnitEth) {
  const contract = await getSignerContract();
  const tx = await contract.listREC(recId, toWei(pricePerUnitEth));
  await tx.wait();
}

export async function buyREC(recId, amount, unitPriceWei) {
  const contract = await getSignerContract();
  try {
    if (amount && Number(amount) > 0) {
      const totalValue = unitPriceWei * BigInt(amount);
      const tx = await contract["buyREC(uint256,uint256)"](recId, BigInt(amount), { value: totalValue });
      await tx.wait();
      return;
    }
    const tx = await contract["buyREC(uint256)"](recId, { value: unitPriceWei });
    await tx.wait();
  } catch (error) {
    throw new Error(formatContractError(error));
  }
}
