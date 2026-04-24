
import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Route, Routes, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  CircleDollarSign,
  Filter,
  Flame,
  Gauge,
  History,
  Leaf,
  LoaderCircle,
  Network,
  RadioTower,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  ShoppingCart,
  Wallet,
  Zap
} from "lucide-react";
import { api } from "./lib/api";
import { connectWallet, CONTRACT_ADDRESS, getConfiguredChain, getSignerContract, shortChainLabel, toWei } from "./lib/contract";
import { useMarketplaceRECs, useUserRECs } from "./hooks/useRecData";

const SOURCE_LABELS = {
  solar: "Solar",
  wind: "Wind",
  hydro: "Hydro",
  geothermal: "Geothermal",
  biomass: "Biomass"
};

function suggestEnergyAmount(plant, windowStart, windowEnd) {
  if (!plant?.expectedCapacityMWh) return "10";
  const startMs = new Date(windowStart).getTime();
  const endMs = new Date(windowEnd).getTime();
  const durationMs = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
    ? endMs - startMs
    : 60 * 60 * 1000;
  const durationRatio = durationMs / (24 * 60 * 60 * 1000);
  // Keep a conservative margin below backend realism thresholds for demo reliability.
  const suggested = Math.max(1, Math.round(plant.expectedCapacityMWh * durationRatio * 0.7));
  return String(suggested);
}

function shortAddress(address) {
  return address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "Not connected";
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : "Pending";
}

function StatusPill({ tone = "default", children }) {
  const tones = {
    default: "border-white/10 bg-white/5 text-slate-300",
    success: "border-emerald-400/20 bg-emerald-500/10 text-emerald-300",
    warning: "border-amber-400/20 bg-amber-500/10 text-amber-300",
    danger: "border-rose-400/20 bg-rose-500/10 text-rose-300",
    accent: "border-cyan-400/20 bg-cyan-500/10 text-cyan-300"
  };
  return <span className={`status-pill ${tones[tone]}`}>{children}</span>;
}

function Field({ label, children, hint }) {
  return (
    <label className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-slate-300">{label}</span>
        {hint && <span className="text-xs text-slate-500">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
      <dt className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">{label}</dt>
      <dd className="mt-2 break-words text-sm font-semibold text-white">{value}</dd>
    </div>
  );
}

function EmptyState({ title, body }) {
  return (
    <div className="glass rounded-xl border border-dashed border-white/10 p-10 text-center">
      <p className="text-lg font-bold text-white">{title}</p>
      <p className="mt-2 text-sm text-slate-400">{body}</p>
    </div>
  );
}

function Shell({ wallet, onConnect, network, connecting, children }) {
  const nav = [
    ["Dashboard", "/dashboard", Gauge],
    ["Producer", "/producer", RadioTower],
    ["Marketplace", "/marketplace", ShoppingCart],
    ["History", "/history", History]
  ];

  return (
    <div className="min-h-screen bg-[#050816] text-slate-100">
      <div className="fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.22),transparent_28%),radial-gradient(circle_at_top_right,rgba(168,85,247,0.2),transparent_30%),linear-gradient(180deg,#040816_0%,#091021_48%,#040816_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:42px_42px]" />
      </div>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/65 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-[linear-gradient(135deg,#22d3ee,#6366f1,#d946ef)] text-white shadow-neon">
              <Zap size={20} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-extrabold tracking-tight text-white">AetherGrid</p>
              <p className="truncate text-xs font-medium text-slate-400">Renewable energy credit exchange</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {nav.map(([label, path, Icon]) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition ${isActive ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`
                }
              >
                <Icon size={16} />{label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden rounded-md border border-white/10 bg-white/5 px-3 py-2 text-right md:block">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Network</p>
              <p className="text-sm font-semibold text-cyan-300">{network}</p>
            </div>
            <button className="button-primary min-w-[164px]" onClick={onConnect} disabled={connecting}>
              <Wallet size={17} />{connecting ? "Connecting..." : wallet ? shortAddress(wallet) : "Connect Wallet"}
            </button>
          </div>
        </div>
      </header>

      <main>{children}</main>
    </div>
  );
}

function Hero({ wallet, onConnect, system, recs, listings }) {
  return (
    <section className="mx-auto grid min-h-[calc(100vh-76px)] max-w-7xl items-center gap-10 px-4 py-12 lg:grid-cols-[1.1fr_0.9fr]">
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65 }}>
        <StatusPill tone="accent">{system.network || shortChainLabel(getConfiguredChain().chainId)} REC issuance and trading rail</StatusPill>
        <h1 className="mt-6 max-w-4xl text-5xl font-extrabold leading-tight tracking-tight text-white md:text-7xl">Issue, trade, and retire renewable energy credits like a real market.</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">AetherGrid simulates plant telemetry, validates reporting windows, mints replay-safe ERC1155 REC batches, and gives teams a serious trading surface for demo-day market flows.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button onClick={onConnect} className="button-primary"><Wallet size={18} />{wallet ? "Wallet Connected" : "Connect MetaMask"}</button>
          <Link to="/producer" className="button-ghost">Open Issuance Desk<ArrowRight size={17} /></Link>
        </div>
        <div className="mt-8 grid max-w-2xl gap-3 sm:grid-cols-3">
          <MetricCard label="Indexed RECs" value={String(recs.length)} />
          <MetricCard label="Open Listings" value={String(listings.length)} />
          <MetricCard label="Chain" value={system.network || shortChainLabel(getConfiguredChain().chainId)} />
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.75 }} className="relative">
        <div className="absolute inset-0 rounded-[28px] bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.22),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(217,70,239,0.18),transparent_28%)] blur-3xl" />
        <div className="glass relative rounded-2xl p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <SignalCard icon={ShieldCheck} label="Oracle verification" value="Deterministic" detail="Registered plants, reporting windows, replay-safe issuance" />
            <SignalCard icon={Network} label="Settlement network" value={system.network || shortChainLabel(getConfiguredChain().chainId)} detail={system.contractAddress ? shortAddress(system.contractAddress) : "Awaiting contract"} />
            <SignalCard icon={Leaf} label="Market format" value="Full batch REC lots" detail="Escrowed ERC1155 listings with atomic purchase" />
            <SignalCard icon={Activity} label="Trust split" value="Chain + index" detail="Blockchain is authoritative, Supabase accelerates reads" />
          </div>
        </div>
      </motion.div>
    </section>
  );
}

function SignalCard({ icon: Icon, label, value, detail }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex items-center justify-between"><span className="rounded-md bg-white/10 p-3 text-cyan-300"><Icon size={18} /></span><div className="h-2 w-2 rounded-full bg-cyan-300 shadow-neon" /></div>
      <p className="mt-5 text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-2 text-xl font-extrabold text-white">{value}</p>
      <p className="mt-2 text-sm text-slate-400">{detail}</p>
    </div>
  );
}

function MetricCard({ label, value }) {
  return (
    <div className="glass rounded-xl p-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-extrabold text-white">{value}</p>
    </div>
  );
}

function Page({ title, subtitle, children, actions }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-slate-500">AetherGrid Control Layer</p>
          <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-white">{title}</h1>
          <p className="mt-3 max-w-3xl text-slate-400">{subtitle}</p>
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

function Stat({ icon: Icon, label, value, detail }) {
  return (
    <div className="glass rounded-xl p-5">
      <div className="flex items-center justify-between"><span className="rounded-md bg-white/10 p-3 text-cyan-300"><Icon size={18} /></span><span className="text-xs font-semibold text-slate-500">{detail}</span></div>
      <p className="mt-6 text-3xl font-extrabold text-white">{value}</p>
      <p className="mt-2 text-sm font-medium text-slate-400">{label}</p>
    </div>
  );
}
function Dashboard({ userRecs, listings, wallet, system, refreshing, refresh }) {
  const retired = userRecs.filter((rec) => rec.status === "retired").length;
  const active = userRecs.length - retired;
  const myListings = listings.filter((listing) => listing.seller?.toLowerCase() === wallet?.toLowerCase());
  const liveValue = myListings.reduce((sum, listing) => sum + Number(listing.price || 0), 0).toFixed(3);

  return (
    <Page title="Market Overview" subtitle="Track issuance throughput, live listings, and contract connectivity across the REC lifecycle." actions={<button className="button-ghost" onClick={refresh}>{refreshing ? <LoaderCircle className="animate-spin" size={16} /> : <RefreshCw size={16} />}Refresh</button>}>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Leaf} label="My RECs" value={userRecs.length} detail="Wallet-scoped view" />
        <Stat icon={ShieldCheck} label="Tradable lots" value={active} detail="Active market inventory" />
        <Stat icon={Flame} label="Retired claims" value={retired} detail="Finalized environmental claim" />
        <Stat icon={CircleDollarSign} label="My live listing value" value={`${liveValue} ETH`} detail="Listings created by your wallet" />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="glass rounded-xl p-5">
          <div className="flex items-center justify-between"><h2 className="text-xl font-extrabold text-white">Recent REC inventory</h2><StatusPill tone="accent">{system.network || shortChainLabel(getConfiguredChain().chainId)}</StatusPill></div>
          <div className="mt-4 space-y-3">
            {userRecs.slice(0, 6).map((rec) => <RecRow key={rec.token_id} rec={rec} />)}
            {!userRecs.length && <EmptyState title="No RECs owned by this wallet" body="Mint from Producer or switch MetaMask account to view another user's inventory." />}
          </div>
        </section>

        <section className="glass rounded-xl p-5">
          <h2 className="text-xl font-extrabold text-white">System posture</h2>
          <div className="mt-4 grid gap-3">
            <Info label="Backend" value={system.healthOk ? "Healthy" : "Unreachable"} />
            <Info label="Configured network" value={system.network || shortChainLabel(getConfiguredChain().chainId)} />
            <Info label="Contract address" value={system.contractAddress ? shortAddress(system.contractAddress) : "Missing"} />
            <Info label="Market mode" value="Oracle-issued, wallet-settled" />
          </div>
        </section>
      </div>
    </Page>
  );
}

function Producer({ wallet, refresh, registry }) {
  const sources = Object.keys(registry);
  const [source, setSource] = useState(sources[0] || "solar");
  const plants = registry[source]?.sites || [];
  const defaultPlant = plants[0];
  const now = new Date();
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const defaultWindowStart = oneHourAgo.toISOString().slice(0, 16);
  const defaultWindowEnd = now.toISOString().slice(0, 16);
  const [form, setForm] = useState(() => ({
    source: sources[0] || "solar",
    plantName: defaultPlant?.plantName || "",
    region: defaultPlant?.region || "",
    gridZone: defaultPlant?.gridZone || "",
    location: defaultPlant?.plantName || "",
    energyAmount: suggestEnergyAmount(defaultPlant, defaultWindowStart, defaultWindowEnd),
    reportingWindowStart: defaultWindowStart,
    reportingWindowEnd: defaultWindowEnd,
    timestamp: now.toISOString().slice(0, 16),
    meterId: defaultPlant ? `${defaultPlant.gridZone}-MTR-001` : "WEST-IN-MTR-001"
  }));
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!sources.length) return;
    if (!sources.includes(source)) {
      const firstSource = sources[0];
      setSource(firstSource);
      setForm((current) => ({ ...current, source: firstSource }));
    }
  }, [sources, source]);

  useEffect(() => {
    const nextPlants = registry[source]?.sites || [];
    const nextPlant = nextPlants[0];
    if (!nextPlant) {
      setForm((current) => ({
        ...current,
        source,
        plantName: "",
        region: "",
        gridZone: "",
        location: ""
      }));
      return;
    }
    setForm((current) => ({
      ...current,
      source,
      plantName: nextPlant.plantName,
      region: nextPlant.region,
      gridZone: nextPlant.gridZone,
      location: nextPlant.plantName,
      energyAmount: suggestEnergyAmount(nextPlant, current.reportingWindowStart, current.reportingWindowEnd),
      meterId: `${nextPlant.gridZone}-MTR-001`
    }));
  }, [source, registry]);

  function updatePlant(plantName) {
    const plant = (registry[source]?.sites || []).find((site) => site.plantName === plantName);
    if (!plant) return;
    setForm((current) => ({
      ...current,
      plantName: plant.plantName,
      region: plant.region,
      gridZone: plant.gridZone,
      location: plant.plantName,
      energyAmount: suggestEnergyAmount(plant, current.reportingWindowStart, current.reportingWindowEnd),
      meterId: `${plant.gridZone}-MTR-001`
    }));
  }

  async function runVerification() {
    setStatus("Running oracle validation...");
    try {
      const payload = {
        ...form,
        owner: wallet || "0x0000000000000000000000000000000000000000",
        timestamp: new Date(form.timestamp).toISOString(),
        reportingWindowStart: new Date(form.reportingWindowStart).toISOString(),
        reportingWindowEnd: new Date(form.reportingWindowEnd).toISOString()
      };
      const result = await api.verifyEnergy(payload);
      setPreview(result);
      setStatus(result.valid ? "Telemetry package validated. Ready to mint." : result.errors.join(", "));
    } catch (error) {
      setStatus(error.message);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (!wallet) {
      setStatus("Connect MetaMask before minting.");
      return;
    }

    setBusy(true);
    setStatus("Issuing REC through oracle wallet...");
    try {
      const payload = {
        ...form,
        owner: wallet,
        timestamp: new Date(form.timestamp).toISOString(),
        reportingWindowStart: new Date(form.reportingWindowStart).toISOString(),
        reportingWindowEnd: new Date(form.reportingWindowEnd).toISOString()
      };
      const result = await api.mintRec(payload);
      setPreview(result.verification);
      if (result.ok === false) {
        setStatus(result.error || result.warning || "Mint did not complete on-chain.");
      } else {
        const tokenLabel = result.tokenId ?? "pending";
        const hashPreview = result.verification?.normalized?.submissionHash?.slice(0, 12) || "n/a";
        setStatus(`Minted REC #${tokenLabel}. Submission ${hashPreview}...`);
      }
      await refresh();
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page title="Issuance Desk" subtitle="Simulate how a REC issuer verifies plant telemetry, reporting windows, grid registration, and meter integrity before minting a batch.">
      <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <form onSubmit={submit} className="glass rounded-xl p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Renewable source"><select className="input" value={source} onChange={(event) => {
              const nextSource = event.target.value;
              setSource(nextSource);
              setForm((current) => ({ ...current, source: nextSource }));
            }}>{sources.map((item) => <option key={item} value={item}>{SOURCE_LABELS[item] || item}</option>)}</select></Field>
            <Field label="Plant profile"><select className="input" value={form.plantName} onChange={(event) => updatePlant(event.target.value)}>{plants.map((plant) => <option key={plant.plantName} value={plant.plantName}>{plant.plantName}</option>)}</select></Field>
            <Field label="Region"><input className="input" value={form.region} onChange={(event) => setForm({ ...form, region: event.target.value })} required /></Field>
            <Field label="Grid zone"><input className="input" value={form.gridZone} onChange={(event) => setForm({ ...form, gridZone: event.target.value.toUpperCase() })} required /></Field>
            <Field label="Meter ID"><input className="input" value={form.meterId} onChange={(event) => setForm({ ...form, meterId: event.target.value.toUpperCase() })} required /></Field>
            <Field label="Energy amount (MWh)" hint="REC batch volume"><input className="input" value={form.energyAmount} onChange={(event) => setForm({ ...form, energyAmount: event.target.value })} type="number" min="1" max="100000" required /></Field>
            <Field label="Reporting window start"><input className="input" value={form.reportingWindowStart} onChange={(event) => setForm({ ...form, reportingWindowStart: event.target.value })} type="datetime-local" required /></Field>
            <Field label="Reporting window end"><input className="input" value={form.reportingWindowEnd} onChange={(event) => setForm({ ...form, reportingWindowEnd: event.target.value })} type="datetime-local" required /></Field>
            <Field label="Issuance timestamp"><input className="input" value={form.timestamp} onChange={(event) => setForm({ ...form, timestamp: event.target.value })} type="datetime-local" required /></Field>
            <Field label="Asset location"><input className="input" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} required /></Field>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className="button-ghost" onClick={runVerification}><ShieldCheck size={17} />Validate package</button>
            <button className="button-primary" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" size={17} /> : <Send size={17} />}Verify and mint</button>
          </div>
          <p className="mt-4 text-sm font-medium text-slate-300">{status || "Select a registered plant, define a reporting window, validate the telemetry, then mint."}</p>
        </form>

        <section className="glass rounded-xl p-6">
          <h2 className="text-xl font-extrabold text-white">Validation panel</h2>
          {preview ? (
            <div className="mt-4 space-y-3">
              <Info label="Decision" value={preview.valid ? "Accepted" : "Rejected"} />
              <Info label="Submission hash" value={preview.normalized?.submissionHash || "Pending"} />
              <Info label="Meter confidence" value={preview.normalized?.iot?.sensorConfidence ? `${preview.normalized.iot.sensorConfidence}` : "Pending"} />
              <Info label="Measured output" value={preview.normalized?.iot?.measuredEnergyMWh ? `${preview.normalized.iot.measuredEnergyMWh} MWh` : "Pending"} />
              <Info label="Inverter efficiency" value={preview.normalized?.iot?.inverterEfficiency ? `${preview.normalized.iot.inverterEfficiency}` : "Pending"} />
              {!preview.valid && <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-200">{preview.errors.join(", ")}</div>}
            </div>
          ) : <EmptyState title="Awaiting telemetry package" body="This panel becomes the oracle decision trail, including replay-safe submission hash and meter quality signals." />}
        </section>
      </div>
    </Page>
  );
}
function Marketplace({ listings, wallet, refresh }) {
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const filtered = listings.filter((listing) => {
    const rec = listing.recs || {};
    const haystack = `${listing.token_id} ${rec.source || ""} ${rec.location || ""} ${listing.seller || ""}`.toLowerCase();
    const matchesSearch = haystack.includes(search.toLowerCase());
    const matchesSource = sourceFilter === "all" || rec.source === sourceFilter;
    return matchesSearch && matchesSource;
  });

  return (
    <Page title="REC Market" subtitle="Browse certified REC lots by source, region, and seller. Each listing represents a full-batch on-chain position escrowed by the contract.">
      <div className="mb-5 grid gap-4 md:grid-cols-[1fr_220px]">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input pl-10" placeholder="Search by token, source, location, or seller" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="relative">
          <Filter size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <select className="input pl-10" value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)}>
            <option value="all">All sources</option>
            {Object.entries(SOURCE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
      </div>
      {!!filtered.length && <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{filtered.map((listing) => <ListingCard key={listing.token_id} listing={listing} wallet={wallet} refresh={refresh} />)}</div>}
      {!filtered.length && <EmptyState title="No matching listings" body="Try another source filter or mint and list a new REC lot from the issuance desk." />}
    </Page>
  );
}

function ListingCard({ listing, wallet, refresh }) {
  const rec = listing.recs || {};
  const [busy, setBusy] = useState(false);
  const isSeller = wallet && listing.seller?.toLowerCase() === wallet.toLowerCase();

  async function buy() {
    setBusy(true);
    try {
      const contract = await getSignerContract();
      const tx = await contract.buyREC(listing.token_id, { value: toWei(listing.price) });
      await tx.wait();
      await refresh();
    } catch (error) {
      window.alert(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.article whileHover={{ y: -6 }} className="glass rounded-xl p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-cyan-300">REC #{listing.token_id}</p>
          <h3 className="mt-2 text-2xl font-extrabold text-white">{rec.energy_amount || "Verified"} MWh</h3>
          <p className="mt-2 text-sm text-slate-400">{SOURCE_LABELS[rec.source] || rec.source || "renewable"} � {rec.location || rec.region || "verified asset"}</p>
        </div>
        <StatusPill tone="success">Live lot</StatusPill>
      </div>
      <div className="mt-5 grid gap-3">
        <Info label="Seller" value={shortAddress(listing.seller)} />
        <Info label="Ask" value={`${listing.price} ETH`} />
      </div>
      <div className="mt-5 flex items-center gap-3">
        <button className="button-primary flex-1" onClick={buy} disabled={busy || !wallet || isSeller}>{busy ? <LoaderCircle className="animate-spin" size={17} /> : <ShoppingCart size={17} />}{isSeller ? "Seller wallet" : "Buy lot"}</button>
        <Link className="button-ghost" to={`/recs/${listing.token_id}`}>Details</Link>
      </div>
    </motion.article>
  );
}

function RecDetail({ recs, listings, wallet, refresh }) {
  const { tokenId } = useParams();
  const rec = recs.find((item) => String(item.token_id) === tokenId);
  const listing = listings.find((item) => String(item.token_id) === tokenId);
  const [price, setPrice] = useState("0.01");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  if (!rec) return <Page title="REC not found" subtitle="The index has not observed this REC yet." />;
  const isOwner = wallet && rec.owner?.toLowerCase() === wallet.toLowerCase();

  async function list() {
    if (!price || Number(price) <= 0) {
      setMessage("Enter a valid ETH price.");
      return;
    }
    setBusy("Listing");
    setMessage("");
    try {
      const contract = await getSignerContract();
      const tx = await contract.listREC(tokenId, toWei(price));
      await tx.wait();
      setMessage("REC listed successfully.");
      await refresh();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy("");
    }
  }

  async function retire() {
    setBusy("Retiring");
    setMessage("");
    try {
      const contract = await getSignerContract();
      const tx = await contract.retireREC(tokenId);
      await tx.wait();
      setMessage("REC retired successfully.");
      await refresh();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <Page title={`REC #${rec.token_id}`} subtitle={`${rec.energy_amount || "Verified"} MWh lot with auditable issuance metadata, live listing state, and retirement finality.`}>
      <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <section className="glass rounded-xl p-6">
          <div className="flex items-center justify-between"><StatusPill tone={rec.status === "retired" ? "warning" : "success"}>{rec.status}</StatusPill><StatusPill tone="accent">{listing ? "Listed for sale" : "Off market"}</StatusPill></div>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <Info label="Owner" value={shortAddress(rec.owner)} />
            <Info label="Source" value={SOURCE_LABELS[rec.source] || rec.source || "Unknown"} />
            <Info label="Location" value={rec.location || "Unknown"} />
            <Info label="Timestamp" value={formatDate(rec.timestamp)} />
            <Info label="Contract" value={shortAddress(CONTRACT_ADDRESS)} />
            <Info label="Listing" value={listing ? `${listing.price} ETH` : "Not listed"} />
          </div>
        </section>
        <section className="glass rounded-xl p-6">
          <h2 className="text-xl font-extrabold text-white">Trading actions</h2>
          <p className="mt-2 text-sm text-slate-400">Price this lot for the market or retire it permanently after purchase. The contract enforces full-batch settlement.</p>
          <div className="mt-5 space-y-3">
            <Field label="Listing price (ETH)"><input className="input" value={price} onChange={(event) => setPrice(event.target.value)} /></Field>
            <button className="button-primary w-full" onClick={list} disabled={!isOwner || rec.status === "retired" || !!listing || !!busy}>{busy === "Listing" ? <LoaderCircle className="animate-spin" size={17} /> : <CircleDollarSign size={17} />}List REC lot</button>
            <button className="button-ghost w-full" onClick={retire} disabled={!isOwner || rec.status === "retired" || !!listing || !!busy}>{busy === "Retiring" ? <LoaderCircle className="animate-spin" size={17} /> : <BadgeCheck size={17} />}Retire lot</button>
            <p className="text-sm text-slate-300">{message || (isOwner ? "Ready for owner-signed market actions." : "Connect the owning wallet to manage this REC.")}</p>
          </div>
        </section>
      </div>
    </Page>
  );
}

function HistoryPage({ recs, listings }) {
  const events = [
    ...recs.map((rec) => ({ key: `rec-${rec.token_id}`, title: rec.status === "retired" ? "REC retired" : "REC issued", token: rec.token_id, time: rec.updated_at || rec.created_at, detail: `Owner ${shortAddress(rec.owner)}` })),
    ...listings.map((listing) => ({ key: `listing-${listing.token_id}`, title: listing.active ? "Listing opened" : "Listing closed", token: listing.token_id, time: listing.updated_at || listing.created_at, detail: `${listing.price} ETH by ${shortAddress(listing.seller)}` }))
  ].sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));

  return (
    <Page title="Activity Feed" subtitle="Track issuance, market actions, and retirement state changes across the indexed REC inventory.">
      <section className="glass rounded-xl p-5">
        <div className="space-y-3">
          {events.map((event) => (
            <div key={event.key} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-start justify-between gap-4">
                <div><p className="font-extrabold text-white">{event.title}</p><p className="mt-1 text-sm text-slate-400">REC #{event.token} � {event.detail}</p></div>
                <p className="text-sm text-slate-500">{formatDate(event.time)}</p>
              </div>
            </div>
          ))}
          {!events.length && <EmptyState title="No indexed activity yet" body="Issue a REC, list it, buy it, and retire it to build a complete market trail." />}
        </div>
      </section>
    </Page>
  );
}

function RecRow({ rec }) {
  return (
    <Link to={`/recs/${rec.token_id}`} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-cyan-400/30 hover:bg-white/[0.06]">
      <div><p className="font-extrabold text-white">REC #{rec.token_id}</p><p className="mt-1 text-sm text-slate-400">{rec.energy_amount || "Verified"} MWh � {SOURCE_LABELS[rec.source] || rec.source || "renewable"}</p></div>
      <StatusPill tone={rec.status === "retired" ? "warning" : "success"}>{rec.status}</StatusPill>
    </Link>
  );
}
export default function App() {
  const [wallet, setWallet] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [recs, setRecs] = useState([]);
  const [listings, setListings] = useState([]);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [registry, setRegistry] = useState({});
  const [system, setSystem] = useState({ healthOk: false, network: "", contractAddress: "" });
  const userRecs = useUserRECs(recs, wallet);
  const marketplaceListings = useMarketplaceRECs(listings);

  async function refresh() {
    setRefreshing(true);
    try {
      const [nextRecs, nextListings, health, config, nextRegistry] = await Promise.all([
        api.recs(),
        api.listings(),
        api.health(),
        api.config(),
        api.plantRegistry()
      ]);
      setRecs(nextRecs);
      setListings(nextListings);
      setRegistry(nextRegistry);
      setSystem({ healthOk: true, network: config.network || health.network || "", contractAddress: config.contractAddress || health.contractAddress || "" });
      setError("");
    } catch (requestError) {
      setError(requestError.message);
      setSystem((previous) => ({ ...previous, healthOk: false }));
    } finally {
      setRefreshing(false);
    }
  }

  async function handleConnect() {
    if (connecting) return;
    setConnecting(true);
    try {
      setWallet(await connectWallet());
      setError("");
    } catch (connectError) {
      setError(connectError.message);
    } finally {
      setConnecting(false);
    }
  }

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 12000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!window.ethereum) return undefined;
    const onAccounts = (accounts) => {
      setWallet(accounts[0] || "");
    };
    window.ethereum.on("accountsChanged", onAccounts);
    return () => window.ethereum.removeListener("accountsChanged", onAccounts);
  }, []);

  useEffect(() => {
    if (!wallet) return;
    refresh();
  }, [wallet]);

  const appContext = useMemo(() => ({ wallet, recs, listings, refresh }), [wallet, recs, listings]);

  return (
    <Shell wallet={wallet} onConnect={handleConnect} connecting={connecting} network={system.network || shortChainLabel(getConfiguredChain().chainId)}>
      {error && <div className="mx-auto mt-4 max-w-7xl px-4"><div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-200">{error}</div></div>}
      <Routes>
        <Route path="/" element={<Hero wallet={wallet} onConnect={handleConnect} system={system} recs={recs} listings={listings} />} />
        <Route path="/dashboard" element={<Dashboard wallet={wallet} userRecs={userRecs} listings={listings} system={system} refreshing={refreshing} refresh={refresh} />} />
        <Route path="/producer" element={<Producer {...appContext} registry={registry} />} />
        <Route path="/marketplace" element={<Marketplace wallet={wallet} listings={marketplaceListings} refresh={refresh} />} />
        <Route path="/recs/:tokenId" element={<RecDetail {...appContext} />} />
        <Route path="/history" element={<HistoryPage {...appContext} />} />
      </Routes>
    </Shell>
  );
}
