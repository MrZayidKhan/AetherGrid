import { useCallback, useEffect, useState } from "react";
import { formatEther } from "ethers";
import { getReadContract } from "../lib/contract";

function toPlainRec(tokenId, rec, listing) {
  return {
    tokenId: Number(tokenId),
    owner: rec.owner,
    energyAmount: Number(rec.energyAmount),
    location: rec.location,
    timestamp: Number(rec.timestamp),
    listed: rec.listed,
    listing: listing.active ? { seller: listing.seller, priceEth: formatEther(listing.price), active: listing.active } : null
  };
}

export function useRecData(wallet) {
  const [userRecs, setUserRecs] = useState([]);
  const [marketRecs, setMarketRecs] = useState([]);
  const [adminStats, setAdminStats] = useState(null);
  const [txHistory, setTxHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!wallet) {
      setUserRecs([]);
      setMarketRecs([]);
      return;
    }

    setLoading(true);
    try {
      const contract = await getReadContract();
      const [ownedTokenIds, listedTokenIds, allUsers, totalMinted, totalSold, totalVolume] = await Promise.all([
        contract.fetchUserRECs(wallet),
        contract.fetchMarketplaceRECs(),
        contract.getAllUsers(),
        contract.totalMinted(),
        contract.totalSold(),
        contract.totalVolumeTraded()
      ]);

      const ownedData = await Promise.all(ownedTokenIds.map(async (id) => {
        const [rec, listing] = await Promise.all([contract.recs(id), contract.listings(id)]);
        return toPlainRec(id, rec, listing);
      }));

      const marketData = await Promise.all(listedTokenIds.map(async (id) => {
        const [rec, listing] = await Promise.all([contract.recs(id), contract.listings(id)]);
        return toPlainRec(id, rec, listing);
      }));

      const userCounts = await Promise.all(
        allUsers.map(async (address) => ({
          address,
          recCount: Number(await contract.userRecCount(address))
        }))
      );

      const soldFilter = contract.filters.REC_Sold();
      const soldEvents = await contract.queryFilter(soldFilter, -2000);
      const history = soldEvents
        .map((event) => ({
          type: "buy",
          tokenId: Number(event.args.tokenId),
          seller: event.args.seller,
          buyer: event.args.buyer,
          priceEth: formatEther(event.args.price),
          blockNumber: event.blockNumber
        }))
        .reverse();

      setUserRecs(ownedData);
      setMarketRecs(marketData.filter((item) => item.listing?.active));
      setAdminStats({
        totalMinted: Number(totalMinted),
        totalSold: Number(totalSold),
        totalVolumeEth: formatEther(totalVolume),
        users: userCounts.sort((a, b) => b.recCount - a.recCount)
      });
      setTxHistory(history);
      setError("");
    } catch (loadError) {
      setError(loadError.message || "Failed to load on-chain data");
    } finally {
      setLoading(false);
    }
  }, [wallet]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { userRecs, marketRecs, adminStats, txHistory, loading, error, refresh };
}
