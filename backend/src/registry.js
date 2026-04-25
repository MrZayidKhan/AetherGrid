import crypto from "node:crypto";
import { formatEther } from "ethers";
import { hasContractConfig, hasSupabaseConfig } from "./config.js";
import { getReadContract } from "./contract.js";
import { getSupabase, upsertUser } from "./supabase.js";

function normalizeAddress(value) {
  return String(value || "").toLowerCase();
}

function numeric(value) {
  return Number(value || 0);
}

const CARBON_KG_PER_MWH = 700;

function isoFromSeconds(value) {
  return value ? new Date(Number(value) * 1000).toISOString() : null;
}

function eth(value) {
  try {
    return formatEther(value ?? 0n);
  } catch {
    return "0";
  }
}

function parseMaybeDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function createMintFingerprint(payload) {
  const canonical = JSON.stringify({
    walletAddress: normalizeAddress(payload.walletAddress),
    energyAmountMWh: numeric(payload.energyAmountMWh),
    generationTimestamp: parseMaybeDate(payload.generationTimestamp),
    location: String(payload.location || "").trim().toLowerCase(),
    sourceType: String(payload.sourceType || "").trim().toLowerCase(),
    meterId: String(payload.meterId || "").trim().toLowerCase(),
    plantName: String(payload.plantName || "").trim().toLowerCase()
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

async function getSupabaseSafe() {
  return hasSupabaseConfig() ? getSupabase() : null;
}

async function readTableRows(table, columns = "*") {
  const supabase = await getSupabaseSafe();
  if (!supabase) return [];
  const { data, error } = await supabase.from(table).select(columns);
  if (error) throw error;
  return data || [];
}

function recStatus(chainRec, retirement) {
  if (retirement) return "retired";
  if (chainRec.isListed && chainRec.availableQuantityMWh > 0) return "listed";
  if (chainRec.availableQuantityMWh === 0) return "sold";
  return "active";
}

function normalizeChainRec(rec) {
  return {
    tokenId: numeric(rec.id),
    owner: normalizeAddress(rec.owner),
    mintedAt: isoFromSeconds(rec.mintedAt),
    chainTimestamp: isoFromSeconds(rec.timestamp ?? rec.mintedAt),
    totalQuantityMWh: numeric(rec.totalEnergy ?? rec.energy),
    availableQuantityMWh: numeric(rec.availableEnergy ?? rec.energy),
    pricePerUnitWei: (rec.pricePerUnit ?? rec.price ?? 0n).toString(),
    pricePerUnitEth: eth(rec.pricePerUnit ?? rec.price ?? 0n),
    isListed: Boolean(rec.isListed),
    sourceType: rec.sourceType || "renewable",
    location: rec.location || "Unspecified",
    plantName: rec.plant || "Grid Node",
    parentRecId: numeric(rec.parentRecId)
  };
}

async function fetchAllChainRecs(contract) {
  const ids = await contract.getAllRECIds();
  const records = await Promise.all(ids.map((id) => contract.recs(id)));
  return records.map(normalizeChainRec);
}

async function queryEvents(contract, eventName) {
  return contract.queryFilter(contract.filters[eventName](), 0, "latest");
}

async function withBlockTimestamps(logs, mapper) {
  const blocks = await Promise.all(logs.map((log) => log.getBlock()));
  return logs.map((log, index) => mapper(log, blocks[index]));
}

function buildMintedByMap(mintLogs) {
  const map = new Map();
  for (const log of mintLogs) {
    map.set(numeric(log.args.recId), normalizeAddress(log.args.owner));
  }
  return map;
}

function buildTimelines({ recs, mintLogs, listEvents, soldEvents, fractionEvents, retirementRows, recRows }) {
  const timelines = new Map(recs.map((rec) => [rec.tokenId, []]));
  const push = (tokenId, item) => {
    if (!timelines.has(tokenId)) timelines.set(tokenId, []);
    timelines.get(tokenId).push(item);
  };

  for (const log of mintLogs) {
    push(numeric(log.args.recId), {
      type: "minted",
      timestamp: isoFromSeconds(log.args.mintedAt),
      title: "Minted",
      detail: `${numeric(log.args.energy)} MWh minted by ${normalizeAddress(log.args.owner)}`
    });
  }

  for (const event of listEvents) {
    push(event.tokenId, {
      type: "listed",
      timestamp: event.timestamp,
      title: "Listed",
      detail: `Listed at ${event.pricePerUnitEth} ETH per MWh`
    });
  }

  for (const event of soldEvents) {
    push(event.tokenId, {
      type: "sold",
      timestamp: event.timestamp,
      title: "Sale executed",
      detail: `Sold by ${event.seller} to ${event.buyer} for ${event.totalPriceEth} ETH`
    });
  }

  for (const event of fractionEvents) {
    const sourceRecId = event.sourceRecId;
    const buyerRecId = event.buyerRecId;
    push(sourceRecId, {
      type: "trade",
      timestamp: event.timestamp,
      title: "Partial trade",
      detail: `${event.quantityMWh} MWh sold at ${event.pricePerUnitEth} ETH/MWh`
    });
    push(buyerRecId, {
      type: "purchase",
      timestamp: event.timestamp,
      title: "Purchased",
      detail: `${event.quantityMWh} MWh purchased from REC #${sourceRecId}`
    });
  }

  for (const row of retirementRows) {
    push(numeric(row.token_id), {
      type: "retired",
      timestamp: row.retired_at,
      title: "Retired",
      detail: `${numeric(row.quantity_mwh)} MWh retired${row.purpose ? ` for ${row.purpose}` : ""}`
    });
  }

  for (const row of recRows) {
    if (!row.generation_timestamp && !row.meter_id) continue;
    push(numeric(row.token_id), {
      type: "metadata",
      timestamp: row.generation_timestamp || row.timestamp || null,
      title: "Metadata recorded",
      detail: [
        row.generation_timestamp ? `Generated ${row.generation_timestamp}` : null,
        row.meter_id ? `Meter ${row.meter_id}` : null
      ].filter(Boolean).join(" · ")
    });
  }

  for (const [tokenId, items] of timelines.entries()) {
    items.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
    timelines.set(tokenId, items);
  }

  return timelines;
}

function buildPurchaseHistory(tokenId, soldEvents, fractionEvents) {
  const history = [];
  for (const event of fractionEvents) {
    if (event.sourceRecId === tokenId || event.buyerRecId === tokenId) {
      history.push({
        sourceRecId: event.sourceRecId,
        buyerRecId: event.buyerRecId,
        seller: event.seller,
        buyer: event.buyer,
        quantityMWh: event.quantityMWh,
        pricePerUnitEth: event.pricePerUnitEth,
        totalPriceEth: event.totalPriceEth,
        timestamp: event.timestamp
      });
    }
  }

  for (const event of soldEvents) {
    if (event.tokenId === tokenId) {
      history.push({
        sourceRecId: event.tokenId,
        seller: event.seller,
        buyer: event.buyer,
        totalPriceEth: event.totalPriceEth,
        timestamp: event.timestamp
      });
    }
  }

  return history;
}

function toRecDto(chainRec, extras) {
  const metadataRow = extras.recRowsById.get(chainRec.tokenId) || {};
  const retirementRow = extras.retirementsById.get(chainRec.tokenId) || null;
  // Supabase tables can retain rows across contract redeploys (token ids restart at 1).
  // Only treat a REC as retired if the recorded retired wallet still matches the on-chain owner.
  const retirement = retirementRow && normalizeAddress(retirementRow.wallet_address) === chainRec.owner
    ? retirementRow
    : null;
  return {
    tokenId: chainRec.tokenId,
    id: chainRec.tokenId,
    owner: chainRec.owner,
    mintedBy: extras.mintedByMap.get(chainRec.tokenId) || metadataRow.minted_by || chainRec.owner,
    totalQuantityMWh: chainRec.totalQuantityMWh,
    availableQuantityMWh: chainRec.availableQuantityMWh,
    energyAmountMWh: chainRec.totalQuantityMWh,
    pricePerUnitWei: chainRec.pricePerUnitWei,
    pricePerUnitEth: chainRec.pricePerUnitEth,
    sourceType: metadataRow.source_type || chainRec.sourceType,
    location: metadataRow.location || chainRec.location,
    plantName: metadataRow.plant_name || chainRec.plantName,
    meterId: metadataRow.meter_id || null,
    generationTimestamp: metadataRow.generation_timestamp || metadataRow.timestamp || chainRec.chainTimestamp,
    mintedAt: chainRec.mintedAt,
    parentRecId: chainRec.parentRecId,
    isListed: chainRec.isListed,
    currentStatus: recStatus(chainRec, retirement),
    retirement: retirement ? {
      retiredAt: retirement.retired_at,
      purpose: retirement.purpose || "",
      retiredBy: normalizeAddress(retirement.wallet_address),
      quantityMWh: numeric(retirement.energy_retired ?? retirement.quantity_mwh),
      energyRetiredMWh: numeric(retirement.energy_retired ?? retirement.quantity_mwh),
      carbonOffsetKg: numeric(retirement.carbon_offset)
    } : null,
    purchaseHistory: buildPurchaseHistory(chainRec.tokenId, extras.soldEvents, extras.fractionEvents),
    timeline: extras.timelines.get(chainRec.tokenId) || []
  };
}

export async function getRegistrySnapshot() {
  if (!hasContractConfig()) {
    return {
      enabled: false,
      recs: [],
      listings: [],
      sales: [],
      stats: {
        totalRecsMinted: 0,
        totalEnergyGeneratedMWh: 0,
        activeListings: 0,
        soldCreditsMWh: 0,
        retiredCreditsMWh: 0,
        revenueEth: "0"
      }
    };
  }

  const contract = getReadContract();
  const [chainRecs, mintLogs, listLogs, soldLogs, fractionLogs, recRows, retirementRows] = await Promise.all([
    fetchAllChainRecs(contract),
    queryEvents(contract, "REC_Minted"),
    queryEvents(contract, "REC_Listed"),
    queryEvents(contract, "REC_Sold"),
    queryEvents(contract, "REC_FractionSold"),
    readTableRows("recs"),
    readTableRows("retirements")
  ]);

  const recRowsById = new Map(recRows.map((row) => [numeric(row.token_id), row]));
  const retirementsById = new Map(retirementRows.map((row) => [numeric(row.token_id), row]));
  const mintedByMap = buildMintedByMap(mintLogs);
  const [listEvents, soldEvents, fractionEvents] = await Promise.all([
    withBlockTimestamps(listLogs, (log, block) => ({
      tokenId: numeric(log.args.recId),
      pricePerUnitEth: eth(log.args.price),
      timestamp: new Date(Number(block.timestamp) * 1000).toISOString()
    })),
    withBlockTimestamps(soldLogs, (log, block) => ({
      tokenId: numeric(log.args.recId),
      seller: normalizeAddress(log.args.seller),
      buyer: normalizeAddress(log.args.buyer),
      totalPriceEth: eth(log.args.price),
      timestamp: new Date(Number(block.timestamp) * 1000).toISOString()
    })),
    withBlockTimestamps(fractionLogs, (log, block) => ({
      sourceRecId: numeric(log.args.sourceRecId),
      buyerRecId: numeric(log.args.buyerRecId),
      seller: normalizeAddress(log.args.seller),
      buyer: normalizeAddress(log.args.buyer),
      quantityMWh: numeric(log.args.amount),
      pricePerUnitEth: eth(log.args.pricePerUnit),
      totalPriceWei: BigInt(log.args.totalPrice),
      totalPriceEth: eth(log.args.totalPrice),
      timestamp: new Date(Number(block.timestamp) * 1000).toISOString()
    }))
  ]);
  const timelines = buildTimelines({ recs: chainRecs, mintLogs, listEvents, soldEvents, fractionEvents, retirementRows, recRows });
  const recs = chainRecs.map((rec) => toRecDto(rec, {
    recRowsById,
    retirementsById,
    mintedByMap,
    timelines,
    soldEvents,
    fractionEvents
  }));

  const soldCreditsMWh = fractionEvents.reduce((sum, event) => sum + event.quantityMWh, 0);
  const totalEnergyRetiredMWh = retirementRows.reduce(
    (sum, row) => sum + numeric(row.energy_retired ?? row.quantity_mwh),
    0
  );
  const totalCarbonOffsetKg = retirementRows.reduce((sum, row) => sum + numeric(row.carbon_offset), 0);
  const revenueWei = fractionEvents.reduce((sum, event) => sum + event.totalPriceWei, 0n);

  return {
    enabled: true,
    recs: recs.sort((a, b) => b.tokenId - a.tokenId),
    listings: recs.filter((rec) => rec.currentStatus === "listed"),
    sales: fractionEvents,
    stats: {
      totalRecsMinted: mintLogs.length,
      totalEnergyGeneratedMWh: mintLogs.reduce((sum, log) => sum + numeric(log.args.energy), 0),
      activeListings: recs.filter((rec) => rec.currentStatus === "listed").length,
      totalListedRecs: recs.filter((rec) => rec.currentStatus === "listed").length,
      totalListedMWh: recs
        .filter((rec) => rec.currentStatus === "listed")
        .reduce((sum, rec) => sum + rec.availableQuantityMWh, 0),
      soldCreditsMWh,
      totalTradedMWh: soldCreditsMWh,
      retiredCreditsMWh: totalEnergyRetiredMWh,
      totalRetiredMWh: totalEnergyRetiredMWh,
      totalEnergyRetiredMWh,
      totalCarbonOffsetKg,
      // snake_case mirrors requested analytics shape without breaking existing clients
      total_energy_retired: totalEnergyRetiredMWh,
      total_carbon_offset: totalCarbonOffsetKg,
      revenueEth: eth(revenueWei)
    }
  };
}

export function buildWalletPortfolio(snapshot, walletAddress) {
  const wallet = normalizeAddress(walletAddress);
  const ownedCredits = snapshot.recs.filter((rec) => rec.owner === wallet && rec.currentStatus !== "sold");
  const activeCredits = ownedCredits.filter((rec) => rec.currentStatus === "active");
  const listedCredits = ownedCredits.filter((rec) => rec.currentStatus === "listed");
  const retiredCredits = ownedCredits.filter((rec) => rec.currentStatus === "retired");
  const mintedCredits = snapshot.recs.filter((rec) => rec.mintedBy === wallet);
  const sales = snapshot.sales || [];

  const soldCreditsMWh = sales
    .filter((sale) => sale.seller === wallet)
    .reduce((sum, sale) => sum + sale.quantityMWh, 0);
  const retiredCreditsMWh = snapshot.recs
    .filter((rec) => rec.retirement?.retiredBy === wallet)
    .reduce((sum, rec) => sum + (rec.retirement?.quantityMWh || 0), 0);
  const totalCarbonOffsetKg = snapshot.recs
    .filter((rec) => rec.retirement?.retiredBy === wallet)
    .reduce((sum, rec) => sum + (rec.retirement?.carbonOffsetKg || 0), 0);
  const revenueEarnedWei = sales
    .filter((sale) => sale.seller === wallet)
    .reduce((sum, sale) => sum + sale.totalPriceWei, 0n);
  const revenueSpentWei = sales
    .filter((sale) => sale.buyer === wallet)
    .reduce((sum, sale) => sum + sale.totalPriceWei, 0n);

  return {
    wallet,
    stats: {
      totalRecsMinted: mintedCredits.length,
      totalEnergyGeneratedMWh: mintedCredits.reduce((sum, rec) => sum + rec.totalQuantityMWh, 0),
      activeListings: ownedCredits.filter((rec) => rec.currentStatus === "listed").length,
      soldCreditsMWh,
      retiredCreditsMWh,
      totalEnergyRetiredMWh: retiredCreditsMWh,
      totalCarbonOffsetKg,
      total_energy_retired: retiredCreditsMWh,
      total_carbon_offset: totalCarbonOffsetKg,
      revenueEarnedEth: eth(revenueEarnedWei),
      revenueSpentEth: eth(revenueSpentWei)
    },
    credits: ownedCredits,
    groupedCredits: {
      active: activeCredits,
      listed: listedCredits,
      retired: retiredCredits
    }
  };
}

export async function validateMintPayload(payload) {
  if (!normalizeAddress(payload.walletAddress)) throw new Error("walletAddress is required.");
  if (!numeric(payload.energyAmountMWh) || !Number.isInteger(numeric(payload.energyAmountMWh))) {
    throw new Error("energyAmountMWh must be a whole number.");
  }
  if (!parseMaybeDate(payload.generationTimestamp)) throw new Error("generationTimestamp is required.");
  if (!String(payload.location || "").trim()) throw new Error("location is required.");
  if (!String(payload.sourceType || "").trim()) throw new Error("sourceType is required.");

  const fingerprint = createMintFingerprint(payload);
  const supabase = await getSupabaseSafe();

  if (!supabase) {
    return { duplicate: false, fingerprint };
  }

  const { data, error } = await supabase
    .from("recs")
    .select("token_id")
    .eq("metadata_fingerprint", fingerprint)
    .maybeSingle();
  if (error) throw error;

  return {
    duplicate: Boolean(data?.token_id),
    fingerprint
  };
}

export async function saveRecMetadata(tokenId, payload) {
  await validateMintPayload(payload);
  const snapshot = await getRegistrySnapshot();
  const rec = snapshot.recs.find((item) => item.tokenId === numeric(tokenId));
  if (!rec) {
    throw new Error(`REC #${tokenId} was not found on-chain.`);
  }

  const walletAddress = normalizeAddress(payload.walletAddress);
  if (rec.owner !== walletAddress && rec.mintedBy !== walletAddress) {
    throw new Error("Only the REC owner or minter can attach metadata.");
  }

  const supabase = await getSupabaseSafe();
  if (!supabase) {
    return { tokenId: numeric(tokenId), stored: false };
  }

  await upsertUser(supabase, walletAddress);
  const fingerprint = payload.metadataFingerprint || createMintFingerprint(payload);
  const status = rec.currentStatus === "listed" ? "listed" : rec.currentStatus === "retired" ? "retired" : "active";
  const record = {
    token_id: numeric(tokenId),
    owner: rec.owner,
    minted_by: rec.mintedBy,
    energy_amount: numeric(payload.energyAmountMWh),
    total_quantity_mwh: rec.totalQuantityMWh,
    available_quantity_mwh: rec.availableQuantityMWh,
    source: payload.sourceType,
    source_type: payload.sourceType,
    location: payload.location,
    timestamp: parseMaybeDate(payload.generationTimestamp) || rec.generationTimestamp,
    generation_timestamp: parseMaybeDate(payload.generationTimestamp) || rec.generationTimestamp,
    plant_name: payload.plantName || rec.plantName,
    meter_id: payload.meterId || null,
    status,
    metadata_uri: null,
    tx_hash: payload.txHash || null,
    metadata_fingerprint: fingerprint,
    submission_hash: payload.txHash || null
  };

  const { error } = await supabase.from("recs").upsert(record, { onConflict: "token_id" });
  if (error) throw error;
  return { tokenId: numeric(tokenId), stored: true, metadataFingerprint: fingerprint };
}

export async function retireRec(tokenId, payload) {
  const snapshot = await getRegistrySnapshot();
  const rec = snapshot.recs.find((item) => item.tokenId === numeric(tokenId));
  if (!rec) throw new Error(`REC #${tokenId} was not found on-chain.`);

  const wallet = normalizeAddress(payload.walletAddress);
  if (rec.owner !== wallet) throw new Error("Only the current owner can retire this REC.");
  if (rec.currentStatus === "retired") throw new Error("This REC is already retired.");
  if (rec.currentStatus === "listed") throw new Error("Unlist the REC before retiring it.");
  if (rec.availableQuantityMWh <= 0) throw new Error("Sold-out RECs cannot be retired.");

  const supabase = await getSupabaseSafe();
  if (!supabase) {
    return {
      tokenId: numeric(tokenId),
      stored: false
    };
  }

  await upsertUser(supabase, wallet);

  const energyRetiredMWh = rec.availableQuantityMWh;
  const carbonOffsetKg = energyRetiredMWh * CARBON_KG_PER_MWH;

  // Ensure parent REC row exists before writing retirements (FK: retirements.token_id -> recs.token_id).
  // Some setups may have an empty `recs` table (e.g. fresh DB / no event sync) even though chain data exists.
  const { error: recSeedError } = await supabase
    .from("recs")
    .upsert({
      token_id: numeric(tokenId),
      owner: rec.owner,
      minted_by: rec.mintedBy,
      energy_amount: rec.energyAmountMWh,
      total_quantity_mwh: rec.totalQuantityMWh,
      available_quantity_mwh: rec.availableQuantityMWh,
      source: rec.sourceType,
      source_type: rec.sourceType,
      location: rec.location,
      timestamp: rec.generationTimestamp,
      generation_timestamp: rec.generationTimestamp,
      plant_name: rec.plantName,
      meter_id: rec.meterId,
      status: rec.currentStatus === "listed" ? "listed" : "active"
    }, { onConflict: "token_id" });
  if (recSeedError) throw recSeedError;

  const retirement = {
    token_id: numeric(tokenId),
    wallet_address: wallet,
    quantity_mwh: energyRetiredMWh,
    energy_retired: energyRetiredMWh,
    carbon_offset: carbonOffsetKg,
    purpose: payload.purpose || null,
    retired_at: new Date().toISOString()
  };
  const { error: retirementError } = await supabase.from("retirements").upsert(retirement, { onConflict: "token_id" });
  if (retirementError) throw retirementError;

  const { error: recError } = await supabase
    .from("recs")
    .upsert({
      token_id: numeric(tokenId),
      owner: rec.owner,
      minted_by: rec.mintedBy,
      energy_amount: rec.energyAmountMWh,
      total_quantity_mwh: rec.totalQuantityMWh,
      available_quantity_mwh: rec.availableQuantityMWh,
      source: rec.sourceType,
      source_type: rec.sourceType,
      location: rec.location,
      timestamp: rec.generationTimestamp,
      generation_timestamp: rec.generationTimestamp,
      plant_name: rec.plantName,
      meter_id: rec.meterId,
      status: "retired"
    }, { onConflict: "token_id" });
  if (recError) throw recError;

  const { error: listingError } = await supabase
    .from("listings")
    .upsert({
      token_id: numeric(tokenId),
      seller: rec.owner,
      price: rec.pricePerUnitEth,
      price_per_unit: rec.pricePerUnitEth,
      total_quantity_mwh: rec.totalQuantityMWh,
      available_quantity_mwh: 0,
      active: false
    }, { onConflict: "token_id" });
  if (listingError) throw listingError;

  return {
    success: true,
    tokenId: numeric(tokenId),
    stored: true,
    energy: energyRetiredMWh,
    carbon_offset: carbonOffsetKg,
    retirement: {
      purpose: payload.purpose || "",
      quantityMWh: energyRetiredMWh,
      energyRetiredMWh,
      carbonOffsetKg
    }
  };
}
