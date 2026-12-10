import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { verifyMessage } from "ethers";
import { config, hasContractConfig, hasSupabaseConfig } from "./config.js";
import { buildWalletPortfolio, getRegistrySnapshot, retireRec, saveRecMetadata, validateMintPayload } from "./registry.js";

const app = express();
const router = express.Router();
const WRITE_MAX_AGE_MS = 5 * 60 * 1000;

function readSignedWrite(req, action) {
  const { message, signature } = req.body || {};
  if (typeof message !== "string" || typeof signature !== "string") {
    throw new Error("A wallet signature is required.");
  }

  const { operation, contractAddress, tokenId, issuedAt, payload } = JSON.parse(message);
  const age = Date.now() - issuedAt;
  if (
    operation !== `AetherGrid REC ${action}` ||
    contractAddress !== config.contractAddress.toLowerCase() ||
    tokenId !== req.params.tokenId ||
    !Number.isSafeInteger(issuedAt) ||
    age < -30000 ||
    age > WRITE_MAX_AGE_MS
  ) {
    throw new Error("The signed request does not match this REC or has expired.");
  }

  if (verifyMessage(message, signature).toLowerCase() !== String(payload?.walletAddress).toLowerCase()) {
    throw new Error("The signature must come from the request wallet.");
  }
  return payload;
}

app.use(helmet());
app.use(cors({ origin: config.corsOrigins.length ? config.corsOrigins : true, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

router.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "aethergrid-backend",
    mode: "registry-overlay",
    network: config.networkName,
    contractConfigured: hasContractConfig(),
    contractAddress: config.contractAddress || null,
    supabaseConfigured: hasSupabaseConfig()
  });
});

router.get("/config", (_req, res) => {
  res.json({
    network: config.networkName,
    contractAddress: config.contractAddress || null,
    supabaseConfigured: hasSupabaseConfig()
  });
});

router.get("/analytics", async (_req, res) => {
  try {
    const snapshot = await getRegistrySnapshot();
    res.json({
      ok: true,
      enabled: snapshot.enabled,
      stats: snapshot.stats,
      listings: snapshot.listings,
      recs: snapshot.recs
    });
  } catch (error) {
    res.status(503).json({
      ok: false,
      error: error.message
    });
  }
});

router.get("/recs", async (req, res) => {
  try {
    const snapshot = await getRegistrySnapshot();
    const owner = String(req.query.owner || "").toLowerCase();
    const status = String(req.query.status || "").toLowerCase();
    let recs = snapshot.recs;

    if (owner) {
      recs = recs.filter((rec) => rec.owner === owner || rec.mintedBy === owner);
    }
    if (status) {
      recs = recs.filter((rec) => rec.currentStatus === status);
    }

    res.json({ ok: true, enabled: snapshot.enabled, recs });
  } catch (error) {
    res.status(503).json({ ok: false, error: error.message });
  }
});

router.get("/wallets/:wallet/portfolio", async (req, res) => {
  try {
    const snapshot = await getRegistrySnapshot();
    const portfolio = buildWalletPortfolio(snapshot, req.params.wallet);
    res.json({ ok: true, enabled: snapshot.enabled, ...portfolio });
  } catch (error) {
    res.status(503).json({ ok: false, error: error.message });
  }
});

router.get("/listings", async (_req, res) => {
  try {
    const snapshot = await getRegistrySnapshot();
    res.json({ ok: true, enabled: snapshot.enabled, listings: snapshot.listings });
  } catch (error) {
    res.status(503).json({ ok: false, error: error.message });
  }
});

router.post("/recs/validate-mint", async (req, res) => {
  try {
    const result = await validateMintPayload(req.body || {});
    res.json({ ok: true, ...result });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

router.post("/recs/:tokenId/metadata", async (req, res) => {
  try {
    const result = await saveRecMetadata(req.params.tokenId, readSignedWrite(req, "metadata"));
    res.json({ ok: true, ...result });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

router.post("/recs/:tokenId/retire", async (req, res) => {
  try {
    const result = await retireRec(req.params.tokenId, readSignedWrite(req, "retire"));
    res.json({ ok: true, ...result });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.use(router);
app.use("/api", router);

app.use((_req, res) => {
  res.status(404).json({ ok: false, error: "Not found" });
});

app.listen(config.port, () => {
  console.log(`AetherGrid API listening on http://localhost:${config.port}`);
  console.log(`Backend mode: registry overlay`);
  console.log(`Network: ${config.networkName}`);
});
