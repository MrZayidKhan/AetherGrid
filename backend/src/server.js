import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { config, hasContractConfig } from "./config.js";
import { getReadContract } from "./contract.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: config.corsOrigins.length ? config.corsOrigins : true, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "aethergrid-backend",
    mode: "optional-analytics",
    network: config.networkName,
    contractConfigured: hasContractConfig(),
    contractAddress: config.contractAddress || null
  });
});

app.get("/config", (_req, res) => {
  res.json({
    network: config.networkName,
    contractAddress: config.contractAddress || null
  });
});

app.get("/analytics", async (_req, res) => {
  if (!hasContractConfig()) {
    return res.json({
      ok: true,
      enabled: false,
      stats: {
        totalMinted: 0,
        totalSold: 0,
        totalVolume: "0"
      }
    });
  }

  try {
    const contract = getReadContract();
    const [totalMinted, totalSold, totalVolume] = await Promise.all([
      contract.totalMinted(),
      contract.totalSold(),
      contract.totalVolume()
    ]);

    res.json({
      ok: true,
      enabled: true,
      stats: {
        totalMinted: Number(totalMinted),
        totalSold: Number(totalSold),
        totalVolume: totalVolume.toString()
      }
    });
  } catch (error) {
    res.status(503).json({
      ok: false,
      error: error.message
    });
  }
});

app.use((_req, res) => {
  res.status(404).json({ ok: false, error: "Not found" });
});

app.listen(config.port, () => {
  console.log(`AetherGrid API listening on http://localhost:${config.port}`);
  console.log(`Backend mode: optional analytics only`);
  console.log(`Network: ${config.networkName}`);
});
