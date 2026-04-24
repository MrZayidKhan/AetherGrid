import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { ethers } from "ethers";
import { config, assertRuntimeConfig } from "./config.js";
import { getOracleContract } from "./contract.js";
import { getSupabase, getSubmissionByHash, upsertSubmission, upsertUser } from "./supabase.js";
import { verifyEnergyPayload, buildMetadataURI, getPlantRegistry } from "./verifier.js";
import { attachContractListeners } from "./eventSync.js";
import { syncMinted } from "./eventSync.js";

const app = express();
const erc1155Interface = new ethers.Interface([
  "event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value)"
]);

app.use(helmet());
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

const router = express.Router();

router.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "aethergrid-backend",
    network: config.networkName,
    contractAddress: config.contractAddress
  });
});

router.get("/config", (_req, res) => {
  res.json({
    network: config.networkName,
    contractAddress: config.contractAddress
  });
});

router.get("/plant-registry", (_req, res) => {
  res.json(getPlantRegistry());
});

router.post("/verify-energy", (req, res) => {
  const result = verifyEnergyPayload(req.body);
  res.status(result.valid ? 200 : 422).json(result);
});

router.post("/mint-rec", async (req, res, next) => {
  try {
    const verification = verifyEnergyPayload(req.body);
    if (!verification.valid) {
      return res.status(422).json(verification);
    }

    const supabase = getSupabase();
    const existingSubmission = await getSubmissionByHash(supabase, verification.normalized.submissionHash);
    if (existingSubmission?.status === "minted") {
      return res.status(409).json({
        ok: false,
        error: "Duplicate energy submission already minted",
        submissionHash: verification.normalized.submissionHash,
        tokenId: existingSubmission.token_id
      });
    }

    await upsertSubmission(supabase, {
      submission_hash: verification.normalized.submissionHash,
      wallet_address: verification.normalized.owner,
      payload: verification.normalized,
      status: "pending"
    });

    const metadataURI = buildMetadataURI(verification.normalized);
    const contract = getOracleContract();
    let inferredTokenId = null;
    try {
      const { data: latestRec } = await supabase
        .from("recs")
        .select("token_id")
        .order("token_id", { ascending: false })
        .limit(1)
        .maybeSingle();
      inferredTokenId = latestRec?.token_id ? Number(latestRec.token_id) + 1 : null;
    } catch {
      inferredTokenId = null;
    }
    let expectedTokenId = null;
    if (typeof contract.nextTokenId === "function") {
      try {
        expectedTokenId = Number(await contract.nextTokenId());
      } catch {
        expectedTokenId = null;
      }
    }
    const tx = await contract.mintREC(
      verification.normalized.owner,
      verification.normalized.amount,
      metadataURI,
      verification.normalized.submissionHash
    );
    const receipt = await tx.wait();
    const mintedLog = receipt.logs
      .map((log) => {
        try {
          return contract.interface.parseLog(log);
        } catch {
          return null;
        }
      })
      .find((log) => log?.name === "RECMinted");

    const transferMintLog = !mintedLog
      ? receipt.logs
        .map((log) => {
          try {
            return erc1155Interface.parseLog(log);
          } catch {
            return null;
          }
        })
        .find((log) =>
          log?.name === "TransferSingle" &&
          String(log.args.from).toLowerCase() === ethers.ZeroAddress &&
          String(log.args.to).toLowerCase() === verification.normalized.owner.toLowerCase()
        )
      : null;

    const tokenId = mintedLog
      ? Number(mintedLog.args.tokenId)
      : transferMintLog
        ? Number(transferMintLog.args.id)
        : expectedTokenId ?? inferredTokenId ?? null;
    const tokenIdResolved = Number.isFinite(tokenId);
    await upsertUser(supabase, verification.normalized.owner);
    if (tokenIdResolved) {
      await syncMinted({
        tokenId,
        owner: verification.normalized.owner,
        metadata: { ...verification.normalized, metadataURI, txHash: receipt.hash }
      });
    }
    await upsertSubmission(supabase, {
      submission_hash: verification.normalized.submissionHash,
      wallet_address: verification.normalized.owner,
      payload: verification.normalized,
      status: "minted",
      token_id: tokenIdResolved ? tokenId : null,
      tx_hash: receipt.hash
    });

    res.status(201).json({
      ok: true,
      tokenId: tokenIdResolved ? tokenId : null,
      txHash: receipt.hash,
      metadataURI,
      verification,
      warning: tokenIdResolved ? undefined : "Mint confirmed but tokenId could not be inferred from logs."
    });
  } catch (error) {
    const verification = verifyEnergyPayload(req.body || {});
    if (req.body?.owner) {
      try {
        if (verification.normalized?.submissionHash) {
          await upsertSubmission(getSupabase(), {
            submission_hash: verification.normalized.submissionHash,
            wallet_address: verification.normalized.owner,
            payload: verification.normalized,
            status: "failed"
          });
        }
      } catch {}
    }
    console.error("mint-rec failed:", error);
    return res.status(200).json({
      ok: false,
      tokenId: null,
      txHash: null,
      metadataURI: null,
      verification,
      error: error.shortMessage || error.message || "Mint failed",
      warning: "Mint request failed upstream; verification succeeded locally."
    });
  }
});

router.get("/recs", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("recs")
      .select("*")
      .order("token_id", { ascending: false });
    if (error) {
      console.error("Failed to fetch recs:", error);
      return res.status(200).json([]);
    }
    res.json(data || []);
  } catch (error) {
    console.error("Unexpected /recs handler failure:", error);
    res.status(200).json([]);
  }
});

router.get("/listings", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: listings, error: listingsError } = await supabase
      .from("listings")
      .select("*")
      .eq("active", true)
      .order("token_id", { ascending: false });

    if (listingsError) {
      console.error("Failed to fetch listings:", listingsError);
      return res.status(200).json([]);
    }

    const tokenIds = (listings || []).map((listing) => Number(listing.token_id)).filter((id) => Number.isFinite(id));
    if (!tokenIds.length) {
      return res.json([]);
    }

    const { data: recs, error: recsError } = await supabase
      .from("recs")
      .select("*")
      .in("token_id", tokenIds);

    if (recsError) {
      console.error("Failed to hydrate listings with recs:", recsError);
      return res.json((listings || []).map((listing) => ({ ...listing, recs: null })));
    }

    const recByTokenId = new Map((recs || []).map((rec) => [Number(rec.token_id), rec]));
    res.json((listings || []).map((listing) => ({
      ...listing,
      recs: recByTokenId.get(Number(listing.token_id)) || null
    })));
  } catch (error) {
    console.error("Unexpected /listings handler failure:", error);
    res.status(200).json([]);
  }
});

// Keep legacy root routes working while supporting explicit /api prefix.
app.use("/", router);
app.use("/api", router);

app.use((_req, res) => {
  res.status(404).json({
    ok: false,
    error: "Not found"
  });
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({
    ok: false,
    error: error.shortMessage || error.message || "Unexpected server error"
  });
});

try {
  assertRuntimeConfig();
  attachContractListeners(console);
  app.listen(config.port, () => {
    console.log(`AetherGrid API listening on http://localhost:${config.port}`);
    console.log(`Mirroring contract ${config.contractAddress} on ${config.networkName}`);
  });
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
