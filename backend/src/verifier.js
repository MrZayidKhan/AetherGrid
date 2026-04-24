const ALLOWED_SOURCES = new Set(["solar", "wind", "hydro", "geothermal", "biomass"]);
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const FUTURE_DRIFT_MS = 5 * 60 * 1000;
const MIN_WINDOW_MS = 15 * 60 * 1000;

const PLANT_REGISTRY = {
  solar: {
    sites: [
      { plantName: "Jaipur Solar Park", region: "Rajasthan, IN", gridZone: "WEST-IN", expectedCapacityMWh: 180 },
      { plantName: "Kutch Solar Array", region: "Gujarat, IN", gridZone: "WEST-IN", expectedCapacityMWh: 220 }
    ]
  },
  wind: {
    sites: [
      { plantName: "Jaisalmer Wind Corridor", region: "Rajasthan, IN", gridZone: "NORTH-IN", expectedCapacityMWh: 240 },
      { plantName: "Tuticorin Wind Farm", region: "Tamil Nadu, IN", gridZone: "SOUTH-IN", expectedCapacityMWh: 210 }
    ]
  },
  hydro: {
    sites: [
      { plantName: "Tehri Hydro Station", region: "Uttarakhand, IN", gridZone: "NORTH-IN", expectedCapacityMWh: 320 },
      { plantName: "Sharavathi Hydro Basin", region: "Karnataka, IN", gridZone: "SOUTH-IN", expectedCapacityMWh: 280 }
    ]
  },
  geothermal: {
    sites: [
      { plantName: "Puga Geothermal Pilot", region: "Ladakh, IN", gridZone: "NORTH-IN", expectedCapacityMWh: 95 }
    ]
  },
  biomass: {
    sites: [
      { plantName: "Punjab Biomass Cluster", region: "Punjab, IN", gridZone: "NORTH-IN", expectedCapacityMWh: 140 },
      { plantName: "Mysuru Biomass CHP", region: "Karnataka, IN", gridZone: "SOUTH-IN", expectedCapacityMWh: 125 }
    ]
  }
};

function deterministicFloat(seed, min, max, precision = 3) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const normalized = hash / 0xffffffff;
  return Number((min + (max - min) * normalized).toFixed(precision));
}

export function simulateIoTReading(input) {
  const seed = [
    input.owner || "",
    input.source || "",
    input.location || "",
    input.timestamp || "",
    input.energyAmount || "",
    input.meterId || ""
  ].join("|");
  const jitter = deterministicFloat(seed, 0.92, 1.03);
  return {
    meterId: input.meterId || `MTR-${seed.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0) % 90000 + 10000}`,
    gridFrequencyHz: deterministicFloat(`${seed}:freq`, 49.9, 50.1, 2),
    inverterEfficiency: deterministicFloat(`${seed}:eff`, 0.94, 0.985),
    sensorConfidence: deterministicFloat(`${seed}:sensor`, 0.95, 0.995),
    measuredEnergyMWh: Number((Number(input.energyAmount) * jitter).toFixed(3))
  };
}

export function buildSubmissionHashRecord(payload) {
  return {
    owner: String(payload.owner || "").toLowerCase().trim(),
    energyAmount: Number(payload.energyAmount),
    source: String(payload.source || "").toLowerCase().trim(),
    plantName: String(payload.plantName || "").trim().toLowerCase(),
    region: String(payload.region || "").trim().toLowerCase(),
    gridZone: String(payload.gridZone || "").trim().toUpperCase(),
    location: String(payload.location || "").trim().toLowerCase(),
    timestamp: new Date(payload.timestamp || Date.now()).toISOString(),
    reportingWindowStart: new Date(payload.reportingWindowStart || payload.timestamp || Date.now()).toISOString(),
    reportingWindowEnd: new Date(payload.reportingWindowEnd || payload.timestamp || Date.now()).toISOString(),
    meterId: String(payload.meterId || "").trim().toUpperCase()
  };
}

export function computeSubmissionHash(record) {
  const canonical = JSON.stringify(record);
  return `0x${createHash("sha256").update(canonical).digest("hex")}`;
}

export function verifyEnergyPayload(payload) {
  const errors = [];
  const energyAmount = Number(payload.energyAmount);
  const timestamp = new Date(payload.timestamp || Date.now());
  const source = String(payload.source || "").toLowerCase();
  const location = String(payload.location || "").trim();
  const plantName = String(payload.plantName || "").trim();
  const region = String(payload.region || "").trim();
  const gridZone = String(payload.gridZone || "").trim().toUpperCase();
  const owner = String(payload.owner || "").toLowerCase().trim();
  const reportingWindowStart = new Date(payload.reportingWindowStart || payload.timestamp || Date.now());
  const reportingWindowEnd = new Date(
    payload.reportingWindowEnd || (payload.reportingWindowStart ? new Date(payload.reportingWindowStart).getTime() + MIN_WINDOW_MS : Date.now())
  );
  const now = Date.now();
  const hasValidTimestamp = !Number.isNaN(timestamp.getTime());
  const hasValidWindowStart = !Number.isNaN(reportingWindowStart.getTime());
  const hasValidWindowEnd = !Number.isNaN(reportingWindowEnd.getTime());
  const safeTimestampIso = hasValidTimestamp ? timestamp.toISOString() : new Date(now).toISOString();
  const safeWindowStartIso = hasValidWindowStart ? reportingWindowStart.toISOString() : safeTimestampIso;
  const safeWindowEndIso = hasValidWindowEnd
    ? reportingWindowEnd.toISOString()
    : new Date(new Date(safeWindowStartIso).getTime() + MIN_WINDOW_MS).toISOString();

  if (!Number.isFinite(energyAmount) || energyAmount <= 0 || energyAmount > 100000) {
    errors.push("energyAmount must be between 0 and 100000 MWh");
  }

  if (!hasValidTimestamp) {
    errors.push("timestamp must be a valid ISO date");
  } else if (timestamp.getTime() < now - MAX_AGE_MS || timestamp.getTime() > now + FUTURE_DRIFT_MS) {
    errors.push("timestamp must be within the last 24 hours and no more than 5 minutes in the future");
  }

  if (!ALLOWED_SOURCES.has(source)) {
    errors.push(`source must be one of: ${Array.from(ALLOWED_SOURCES).join(", ")}`);
  }

  if (location.length < 2 || location.length > 120) {
    errors.push("location must be 2-120 characters");
  }

  if (plantName.length < 3 || plantName.length > 120) {
    errors.push("plantName must be 3-120 characters");
  }

  if (region.length < 2 || region.length > 80) {
    errors.push("region must be 2-80 characters");
  }

  if (!/^[A-Z-]{4,16}$/.test(gridZone)) {
    errors.push("gridZone must be 4-16 characters using uppercase letters and hyphens");
  }

  if (!hasValidWindowStart || !hasValidWindowEnd) {
    errors.push("reporting window must use valid ISO dates");
  } else {
    const durationMs = reportingWindowEnd.getTime() - reportingWindowStart.getTime();
    if (durationMs < MIN_WINDOW_MS || durationMs > MAX_AGE_MS) {
      errors.push("reporting window must be between 15 minutes and 24 hours");
    }
    if (reportingWindowEnd.getTime() > now + FUTURE_DRIFT_MS) {
      errors.push("reporting window end cannot be more than 5 minutes in the future");
    }
  }

  if (payload.owner !== undefined && owner.length && !/^0x[a-fA-F0-9]{40}$/.test(owner)) {
    errors.push("owner must be a valid wallet address");
  }

  const iot = simulateIoTReading({
    ...payload,
    energyAmount,
    owner,
    location,
    source,
    plantName,
    region,
    gridZone,
    timestamp: safeTimestampIso,
    reportingWindowStart: safeWindowStartIso,
    reportingWindowEnd: safeWindowEndIso
  });
  if (iot.sensorConfidence < 0.9) errors.push("sensor confidence too low");
  if (iot.inverterEfficiency < 0.9) errors.push("inverter efficiency below verification threshold");
  if (Math.abs(iot.measuredEnergyMWh - energyAmount) / Math.max(energyAmount, 1) > 0.08) {
    errors.push("meter reading variance exceeds oracle tolerance");
  }

  const sourceRegistry = PLANT_REGISTRY[source];
  const matchedPlant = sourceRegistry?.sites.find((site) => site.plantName.toLowerCase() === plantName.toLowerCase());
  if (!matchedPlant) {
    errors.push("plantName is not recognized for the selected renewable source");
  } else {
    if (matchedPlant.region.toLowerCase() !== region.toLowerCase()) {
      errors.push("region does not match the registered plant profile");
    }
    if (matchedPlant.gridZone.toUpperCase() !== gridZone) {
      errors.push("gridZone does not match the registered plant profile");
    }
    const maxExpected = matchedPlant.expectedCapacityMWh * ((reportingWindowEnd.getTime() - reportingWindowStart.getTime()) / MAX_AGE_MS);
    if (energyAmount > Math.max(10, maxExpected * 1.4)) {
      errors.push("energyAmount exceeds realistic output for the selected plant and reporting window");
    }
  }

  const submissionRecord = buildSubmissionHashRecord({
    owner,
    energyAmount,
    source,
    plantName,
    region,
    gridZone,
    location,
    timestamp: safeTimestampIso,
    reportingWindowStart: safeWindowStartIso,
    reportingWindowEnd: safeWindowEndIso,
    meterId: iot.meterId
  });
  const submissionHash = computeSubmissionHash(submissionRecord);

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      owner,
      energyAmount,
      source,
      plantName,
      region,
      gridZone,
      location,
      timestamp: safeTimestampIso,
      reportingWindowStart: safeWindowStartIso,
      reportingWindowEnd: safeWindowEndIso,
      amount: Math.max(1, Math.round(energyAmount)),
      meterId: iot.meterId,
      iot,
      submissionHash
    }
  };
}

export function buildMetadataURI(record) {
  const metadata = {
    name: `AetherGrid REC - ${record.energyAmount} MWh ${record.source}`,
    description: "Verified renewable energy credit minted by AetherGrid on Polygon Amoy.",
    image: "https://placehold.co/1200x800/ffffff/3b82f6?text=AetherGrid+REC",
    attributes: [
      { trait_type: "Energy MWh", value: record.energyAmount },
      { trait_type: "Source", value: record.source },
      { trait_type: "Plant", value: record.plantName },
      { trait_type: "Region", value: record.region },
      { trait_type: "Grid Zone", value: record.gridZone },
      { trait_type: "Location", value: record.location },
      { trait_type: "Timestamp", value: record.timestamp },
      { trait_type: "Reporting Window Start", value: record.reportingWindowStart },
      { trait_type: "Reporting Window End", value: record.reportingWindowEnd },
      { trait_type: "Meter", value: record.meterId },
      { trait_type: "Submission Hash", value: record.submissionHash }
    ]
  };

  return `data:application/json;base64,${Buffer.from(JSON.stringify(metadata)).toString("base64")}`;
}

export function getPlantRegistry() {
  return PLANT_REGISTRY;
}
import { createHash } from "node:crypto";
