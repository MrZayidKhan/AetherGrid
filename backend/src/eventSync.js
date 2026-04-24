import { ethers } from "ethers";
import { getReadContract } from "./contract.js";
import { getSupabase, upsertUser } from "./supabase.js";

function normalizeAddress(value) {
  return String(value || "").toLowerCase();
}

function decodeMetadata(metadataURI) {
  try {
    if (!metadataURI?.startsWith("data:application/json;base64,")) return {};
    const encoded = metadataURI.split(",", 2)[1];
    const json = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
    const attributes = Object.fromEntries((json.attributes || []).map((attribute) => [attribute.trait_type, attribute.value]));
    return {
      energyAmount: attributes["Energy MWh"] ?? null,
      source: attributes.Source ?? null,
      location: attributes.Location ?? null,
      timestamp: attributes.Timestamp ?? null,
      submissionHash: attributes["Submission Hash"] ?? null
    };
  } catch {
    return {};
  }
}

export async function syncMinted({ tokenId, owner, metadata = {} }) {
  const supabase = getSupabase();
  const normalizedOwner = normalizeAddress(owner);
  await upsertUser(supabase, normalizedOwner);
  const decodedMetadata = decodeMetadata(metadata.metadataURI);
  const { error } = await supabase.from("recs").upsert({
    token_id: Number(tokenId),
    owner: normalizedOwner,
    energy_amount: metadata.energyAmount ?? decodedMetadata.energyAmount ?? null,
    source: metadata.source ?? decodedMetadata.source ?? null,
    location: metadata.location ?? decodedMetadata.location ?? null,
    timestamp: metadata.timestamp ?? decodedMetadata.timestamp ?? new Date().toISOString(),
    status: "active",
    metadata_uri: metadata.metadataURI ?? null,
    tx_hash: metadata.txHash ?? null,
    submission_hash: metadata.submissionHash ?? decodedMetadata.submissionHash ?? null
  }, { onConflict: "token_id" });
  if (error) throw error;
}

export async function syncListed({ tokenId, price, seller }) {
  const supabase = getSupabase();
  const normalizedSeller = normalizeAddress(seller);
  await upsertUser(supabase, normalizedSeller);
  const { error: listingError } = await supabase.from("listings").upsert({
    token_id: Number(tokenId),
    price: ethers.formatEther(price),
    seller: normalizedSeller,
    active: true
  }, { onConflict: "token_id" });
  if (listingError) throw listingError;
}

export async function syncSold({ tokenId, buyer }) {
  const supabase = getSupabase();
  const normalizedBuyer = normalizeAddress(buyer);
  await upsertUser(supabase, normalizedBuyer);
  const { error: recError } = await supabase
    .from("recs")
    .update({ owner: normalizedBuyer })
    .eq("token_id", Number(tokenId));
  if (recError) throw recError;

  const { error: listingError } = await supabase
    .from("listings")
    .update({ active: false })
    .eq("token_id", Number(tokenId));
  if (listingError) throw listingError;
}

export async function syncRetired({ tokenId }) {
  const supabase = getSupabase();
  const { error: recError } = await supabase
    .from("recs")
    .update({ status: "retired" })
    .eq("token_id", Number(tokenId));
  if (recError) throw recError;

  const { error: listingError } = await supabase
    .from("listings")
    .update({ active: false })
    .eq("token_id", Number(tokenId));
  if (listingError) throw listingError;
}

export function attachContractListeners(logger = console) {
  const contract = getReadContract();

  contract.on("RECMinted", async (tokenId, owner, amount, submissionHash, metadataURI, event) => {
    try {
      logger.log(`RECMinted token=${tokenId} owner=${owner}`);
      await syncMinted({
        tokenId,
        owner,
        metadata: { metadataURI, txHash: event.log.transactionHash, submissionHash, amount: Number(amount) }
      });
    } catch (error) {
      logger.error("Failed to sync RECMinted", error);
    }
  });

  contract.on("RECListed", async (tokenId, seller, price) => {
    try {
      logger.log(`RECListed token=${tokenId} price=${ethers.formatEther(price)} seller=${seller}`);
      await syncListed({ tokenId, price, seller });
    } catch (error) {
      logger.error("Failed to sync RECListed", error);
    }
  });

  contract.on("RECSold", async (tokenId, seller, buyer) => {
    try {
      logger.log(`RECSold token=${tokenId} seller=${seller} buyer=${buyer}`);
      await syncSold({ tokenId, buyer });
    } catch (error) {
      logger.error("Failed to sync RECSold", error);
    }
  });

  contract.on("RECRetired", async (tokenId) => {
    try {
      logger.log(`RECRetired token=${tokenId}`);
      await syncRetired({ tokenId });
    } catch (error) {
      logger.error("Failed to sync RECRetired", error);
    }
  });

  return contract;
}
