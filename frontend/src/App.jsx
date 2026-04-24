import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  Gauge,
  LoaderCircle,
  Shield,
  ShoppingCart,
  SunMedium,
  Wallet,
  Wind,
  Zap
} from "lucide-react";
import { buyREC, listREC, mintREC, useAdminAnalytics, useContractCompatibility, useMarketplaceRECs, useUserRECs } from "./hooks/useAetherGrid";
import { getConfiguredChain, isAdminAddress, shortChainLabel } from "./lib/contract";
import { useWallet } from "./hooks/useWallet";
import "./styles.css";

const PLANT_OPTIONS = [
  { plant: "Solar Ridge", location: "Rajasthan", sourceType: "solar" },
  { plant: "Wind Coast", location: "Tamil Nadu", sourceType: "wind" },
  { plant: "Hydro Vale", location: "Uttarakhand", sourceType: "hydro" },
  { plant: "BioLoop Park", location: "Maharashtra", sourceType: "biomass" }
];

const SOURCE_LABELS = {
  solar: "Solar",
  wind: "Wind",
  hydro: "Hydro",
  biomass: "Biomass",
  renewable: "Renewable"
};

function shortAddress(address) {
  return address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "Not connected";
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : "Pending";
}

function Badge({ children, tone = "default" }) {
  const tones = {
    default: "border-white/10 bg-white/5 text-slate-300",
    success: "border-emerald-400/20 bg-emerald-500/10 text-emerald-300",
    danger: "border-rose-400/20 bg-rose-500/10 text-rose-300",
    accent: "border-cyan-400/20 bg-cyan-500/10 text-cyan-300",
    muted: "border-violet-400/20 bg-violet-500/10 text-violet-300"
  };
  return <span className={`status-pill ${tones[tone]}`}>{children}</span>;
}

function Panel({ title, subtitle, action, children }) {
  return (
    <section className="glass rounded-2xl p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white">{title}</h2>
          {subtitle && <p className="mt-2 text-sm text-slate-400">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function MetricCard({ label, value, detail }) {
  return (
    <div className="glass rounded-xl p-5">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-extrabold text-white">{value}</p>
      <p className="mt-2 text-sm text-slate-400">{detail}</p>
    </div>
  );
}

function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
      {message}
    </div>
  );
}

function ContractWarning({ error, onRetry }) {
  return (
    <div className="mx-auto mt-4 max-w-7xl px-4">
      <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-5 py-4 text-sm text-rose-100">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-bold">Contract compatibility issue</p>
            <p className="mt-1 text-rose-200">{error}</p>
            <p className="mt-2 text-rose-200">Redeploy the latest contract, then update `VITE_CONTRACT_ADDRESS` to the new deployed address.</p>
          </div>
          <button className="button-ghost" onClick={onRetry}>Retry Check</button>
        </div>
      </div>
    </div>
  );
}

function Shell({ address, isAdmin, onConnect, children }) {
  const nav = isAdmin
    ? [["Admin", "/admin", Shield]]
    : [["Dashboard", "/dashboard", Gauge], ["Marketplace", "/marketplace", ShoppingCart]];

  return (
    <div className="min-h-screen bg-[#07111f] text-slate-100">
      <div className="fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(34,211,238,0.22),transparent_20%),radial-gradient(circle_at_84%_16%,rgba(99,102,241,0.22),transparent_24%),radial-gradient(circle_at_80%_80%,rgba(217,70,239,0.16),transparent_20%),linear-gradient(180deg,#030712_0%,#07111f_45%,#08131f_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:48px_48px] opacity-40" />
      </div>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/70 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-[linear-gradient(135deg,#22d3ee,#6366f1,#d946ef)] text-white shadow-neon"><Zap size={20} /></span>
            <div>
              <p className="text-lg font-extrabold text-white">AetherGrid</p>
              <p className="text-xs text-slate-400">Renewable Energy Credit Exchange</p>
            </div>
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {nav.map(([label, path, Icon]) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) => `flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold ${isActive ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}
              >
                <Icon size={16} />{label}
              </NavLink>
            ))}
          </nav>
          <button className="button-primary min-w-[174px]" onClick={onConnect}><Wallet size={16} />{address ? shortAddress(address) : "Connect Wallet"}</button>
        </div>
      </header>
      {children}
    </div>
  );
}

function Landing({ connect, connecting, address, error, compatible, isAdmin }) {
  const navigate = useNavigate();

  async function handleStart() {
    const next = await connect();
    if (!next) return;
    navigate(isAdminAddress(next) ? "/admin" : "/dashboard");
  }

  return (
    <div className="mx-auto grid min-h-[calc(100vh-76px)] max-w-7xl items-center gap-8 px-4 py-12 lg:grid-cols-[1.1fr_0.9fr]">
      <div>
        <Badge tone="accent">{shortChainLabel(getConfiguredChain().chainId)} fractional REC market</Badge>
        <h1 className="mt-6 max-w-4xl text-5xl font-extrabold leading-tight tracking-tight text-white md:text-7xl">Trade renewable credits with provenance, pricing depth, and clean roles.</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">AetherGrid now supports authenticated mint metadata, unit pricing for fractional trades, and a view-only admin surface. The contract stays the source of truth throughout.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button className="button-primary" onClick={handleStart} disabled={connecting || !compatible}>{connecting ? <LoaderCircle className="animate-spin" size={16} /> : <Wallet size={16} />}Connect and continue</button>
          {!isAdmin && <Link to="/marketplace" className="button-ghost">Browse market<ArrowRight size={16} /></Link>}
        </div>
        {address && <p className="mt-4 text-sm text-cyan-300">Connected wallet: {shortAddress(address)}</p>}
        {error && <p className="mt-3 text-sm text-rose-300">{error}</p>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <MetricCard label="Minting" value="Metadata-backed" detail="Plant, location, and source type attach on-chain." />
        <MetricCard label="Marketplace" value="Per credit" detail="Listings price each unit instead of all-or-nothing lots." />
        <MetricCard label="Admin" value="View only" detail="Admin wallets get analytics, not trading actions." />
        <MetricCard label="Buyer flow" value="Fractional" detail="Buy the exact amount you need and receive a new REC lot." />
      </div>
    </div>
  );
}

function MintPanel({ onMint, action, disabled }) {
  const [form, setForm] = useState({
    energy: "100",
    plant: PLANT_OPTIONS[0].plant,
    location: PLANT_OPTIONS[0].location,
    sourceType: PLANT_OPTIONS[0].sourceType
  });

  function handlePlantChange(value) {
    const option = PLANT_OPTIONS.find((item) => item.plant === value);
    if (!option) return;
    setForm((prev) => ({
      ...prev,
      plant: option.plant,
      location: option.location,
      sourceType: option.sourceType
    }));
  }

  async function submit() {
    await onMint(form, () => setForm((prev) => ({ ...prev, energy: "100" })));
  }

  return (
    <Panel title="Mint REC" subtitle="Keep the flow simple while attaching provenance to the credit lot.">
      <label className="text-sm font-semibold text-slate-300">Energy (MWh)</label>
      <input className="input mt-2" type="number" min="1" value={form.energy} onChange={(e) => setForm((prev) => ({ ...prev, energy: e.target.value }))} />

      <label className="mt-4 block text-sm font-semibold text-slate-300">Plant</label>
      <select className="input mt-2" value={form.plant} onChange={(e) => handlePlantChange(e.target.value)}>
        {PLANT_OPTIONS.map((option) => <option key={option.plant} value={option.plant}>{option.plant}</option>)}
      </select>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <label className="text-sm font-semibold text-slate-300">Location</label>
          <select className="input mt-2" value={form.location} onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}>
            {[...new Set(PLANT_OPTIONS.map((option) => option.location))].map((location) => <option key={location} value={location}>{location}</option>)}
          </select>
        </div>
        <div>
          <label className="text-sm font-semibold text-slate-300">Source</label>
          <select className="input mt-2" value={form.sourceType} onChange={(e) => setForm((prev) => ({ ...prev, sourceType: e.target.value }))}>
            {Object.entries(SOURCE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </div>

      <button className="button-primary mt-4 w-full" onClick={submit} disabled={disabled}>Mint REC</button>
      {action && <p className="mt-3 text-sm text-slate-300">{action}</p>}
    </Panel>
  );
}

function UserRecCard({ rec, priceValue, onPriceChange, onList, listingDisabled }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-glass">
      <div className="flex items-center justify-between gap-3">
        <p className="font-extrabold text-white">REC #{rec.id}</p>
        <Badge tone={rec.isListed ? "accent" : "success"}>{rec.isListed ? "Listed" : "Owned"}</Badge>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <Badge tone="muted">{SOURCE_LABELS[rec.sourceType] || rec.sourceType}</Badge>
        <span className="text-sm text-slate-400">{rec.plant}</span>
      </div>
      <p className="mt-4 text-3xl font-extrabold text-cyan-300">{rec.availableEnergy} / {rec.totalEnergy} MWh</p>
      <p className="mt-2 text-sm text-slate-400">Minted {formatDate(rec.timestamp)} · {rec.location}</p>
      {rec.parentRecId > 0 && <p className="mt-2 text-xs text-violet-300">Derived from REC #{rec.parentRecId}</p>}
      {rec.isListed ? (
        <div className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-sm text-emerald-200">
          Price per credit: {rec.pricePerUnitEth} ETH
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          <input className="input" placeholder="ETH price per credit" value={priceValue} onChange={(e) => onPriceChange(e.target.value)} />
          <button className="button-primary w-full" onClick={onList} disabled={listingDisabled}>List REC</button>
        </div>
      )}
    </article>
  );
}

function DashboardPage({ address, sessionKey }) {
  const { recs, loading, error, refresh } = useUserRECs(address, sessionKey);
  const [price, setPrice] = useState({});
  const [action, setAction] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleMint(form, reset) {
    setBusy(true);
    setAction("Minting REC...");
    try {
      await mintREC(form);
      await refresh();
      reset();
      setAction("REC minted successfully.");
    } catch (err) {
      setAction(err?.message || String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleList(recId) {
    setBusy(true);
    setAction(`Listing REC #${recId}...`);
    try {
      await listREC(recId, price[recId] || "0.01");
      await refresh();
      setAction(`REC #${recId} listed.`);
    } catch (err) {
      setAction(err?.message || String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-4xl font-extrabold text-white">My REC Inventory</h1>
          <p className="mt-3 max-w-2xl text-slate-400">Wallet {shortAddress(address)} owns the REC lots shown below. Mint new inventory with provenance data or list current holdings at a per-credit price.</p>
        </div>
        <Badge>{shortChainLabel(getConfiguredChain().chainId)}</Badge>
      </div>
      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <MintPanel onMint={handleMint} action={action} disabled={busy} />
        <Panel title="Owned RECs" subtitle="Only wallet-owned lots are visible here." action={<button className="button-ghost" onClick={refresh}>{loading ? <LoaderCircle className="animate-spin" size={16} /> : "Refresh"}</button>}>
          <ErrorBanner message={error} />
          {!recs.length && !loading && <p className="mt-4 text-slate-400">No RECs owned yet.</p>}
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {recs.map((rec) => (
              <UserRecCard
                key={rec.id}
                rec={rec}
                priceValue={price[rec.id] || ""}
                onPriceChange={(value) => setPrice((prev) => ({ ...prev, [rec.id]: value }))}
                onList={() => handleList(rec.id)}
                listingDisabled={busy || rec.availableEnergy <= 0}
              />
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function MarketplacePage({ address, sessionKey }) {
  const { recs, loading, error, refresh } = useMarketplaceRECs(sessionKey);
  const [amounts, setAmounts] = useState({});
  const [action, setAction] = useState("");
  const [busyId, setBusyId] = useState(null);

  async function handleBuy(rec) {
    const amount = Number(amounts[rec.id] || rec.availableEnergy);
    setBusyId(rec.id);
    setAction(`Submitting buy for REC #${rec.id}... check MetaMask.`);
    try {
      await buyREC(rec.id, amount, rec.pricePerUnitWei);
      await refresh();
      setAction(`Bought ${amount} credits from REC #${rec.id}.`);
      setAmounts((prev) => ({ ...prev, [rec.id]: "" }));
    } catch (err) {
      setAction(`Buy failed: ${err?.message || String(err)}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-4xl font-extrabold text-white">Marketplace</h1>
          <p className="mt-3 max-w-2xl text-slate-400">Each listing is priced per credit. Buy the exact amount you need and receive a fresh REC lot in your wallet inventory.</p>
        </div>
        <Badge tone="accent">Live Market</Badge>
      </div>
      <Panel title="Listed RECs" subtitle="Fractional listings with provenance context." action={<button className="button-ghost" onClick={refresh}>{loading ? <LoaderCircle className="animate-spin" size={16} /> : "Refresh"}</button>}>
        <ErrorBanner message={error} />
        {action && <p className="mb-4 text-sm text-slate-300">{action}</p>}
        {!recs.length && !loading && <p className="text-slate-400">No listed RECs found.</p>}
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {recs.map((rec) => {
            const amount = Number(amounts[rec.id] || rec.availableEnergy);
            const totalEstimate = amount > 0 ? (Number(rec.pricePerUnitEth || 0) * amount).toFixed(4) : "0.0000";
            return (
              <article key={rec.id} className="rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-glass">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-extrabold text-white">REC #{rec.id}</p>
                  <Badge tone="accent">{shortAddress(rec.owner)}</Badge>
                </div>
                <div className="mt-4 flex items-center gap-2 text-sm text-slate-300">
                  {rec.sourceType === "solar" ? <SunMedium size={16} /> : <Wind size={16} />}
                  <span>{SOURCE_LABELS[rec.sourceType] || rec.sourceType}</span>
                </div>
                <p className="mt-3 text-3xl font-extrabold text-cyan-300">{rec.availableEnergy} MWh</p>
                <p className="mt-2 text-sm text-slate-400">{rec.plant} · {rec.location}</p>
                <p className="mt-3 text-sm text-slate-300">Price per credit: {rec.pricePerUnitEth} ETH</p>
                <div className="mt-4 space-y-3">
                  <input
                    className="input"
                    type="number"
                    min="1"
                    max={rec.availableEnergy}
                    value={amounts[rec.id] || rec.availableEnergy}
                    onChange={(e) => setAmounts((prev) => ({ ...prev, [rec.id]: e.target.value }))}
                  />
                  <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-300">
                    Total estimate: {totalEstimate} ETH
                  </div>
                  <button
                    className="button-primary w-full"
                    disabled={!address || address.toLowerCase() === rec.owner.toLowerCase() || busyId === rec.id}
                    onClick={() => handleBuy(rec)}
                  >
                    {busyId === rec.id ? <LoaderCircle className="animate-spin" size={16} /> : <ShoppingCart size={16} />}
                    Buy credits
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

function UserHistoryRow({ item }) {
  const tone = item.type === "mint" ? "success" : item.type === "buy" ? "accent" : item.type === "sell" ? "muted" : "default";
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <Badge tone={tone}>{item.type.toUpperCase()}</Badge>
        <span className="text-xs text-slate-500">{formatDate(item.timestamp)}</span>
      </div>
      <p className="mt-2 text-sm text-slate-200">{item.description}</p>
    </div>
  );
}

function AdminPage({ address, sessionKey }) {
  const { stats, userMetrics, userHistories, loading, error, refresh } = useAdminAnalytics(true, sessionKey);
  const [expanded, setExpanded] = useState("");

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-4xl font-extrabold text-white">Admin Dashboard</h1>
          <p className="mt-3 max-w-2xl text-slate-400">View-only oversight for {shortAddress(address)}. This surface tracks issuance, trading activity, and per-user histories from contract state and events.</p>
        </div>
        <Badge tone="accent">Admin</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard label="Total RECs minted" value={String(stats.totalMinted)} detail="Primary producer mints" />
        <MetricCard label="Energy traded" value={`${stats.totalEnergyTraded} MWh`} detail="Fractional energy settled" />
        <MetricCard label="Transactions" value={String(stats.totalTransactions)} detail="Buy-side executions" />
        <MetricCard label="Volume" value={`${stats.totalVolumeEth} ETH`} detail="Gross traded value" />
      </div>

      <div className="mt-6">
        <Panel title="User insights" subtitle="Current holdings plus bought and sold totals for each participant." action={<button className="button-ghost" onClick={refresh}>{loading ? <LoaderCircle className="animate-spin" size={16} /> : "Refresh"}</button>}>
          <ErrorBanner message={error} />
          <div className="mt-4 space-y-4">
            {userMetrics.map((user) => {
              const isOpen = expanded === user.address;
              const history = userHistories.get(user.address.toLowerCase()) || [];
              return (
                <div key={user.address} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <button className="flex w-full items-center justify-between gap-4 text-left" onClick={() => setExpanded(isOpen ? "" : user.address)}>
                    <div>
                      <p className="font-extrabold text-white">{shortAddress(user.address)}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge>{user.recCount} RECs owned</Badge>
                        <Badge tone="success">{user.energyOwned} MWh owned</Badge>
                        <Badge tone="accent">{user.totalBought} MWh bought</Badge>
                        <Badge tone="muted">{user.totalSold} MWh sold</Badge>
                      </div>
                    </div>
                    <ChevronDown className={`transition ${isOpen ? "rotate-180" : ""}`} size={18} />
                  </button>
                  {isOpen && (
                    <div className="mt-4 grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
                      <div className="space-y-3">
                        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-300">
                          <p>Current REC count: <span className="font-semibold text-white">{user.recCount}</span></p>
                          <p className="mt-2">Total energy owned: <span className="font-semibold text-white">{user.energyOwned} MWh</span></p>
                          <p className="mt-2">Bought: <span className="font-semibold text-white">{user.totalBought} MWh</span> ({user.buyTransactions} trades)</p>
                          <p className="mt-2">Sold: <span className="font-semibold text-white">{user.totalSold} MWh</span> ({user.sellTransactions} trades)</p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                          <p className="text-sm font-semibold text-slate-200">Current holdings</p>
                          <div className="mt-3 space-y-2">
                            {user.holdings.length ? user.holdings.map((rec) => (
                              <div key={rec.id} className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-300">
                                REC #{rec.id} · {rec.availableEnergy} / {rec.totalEnergy} MWh · {rec.plant}
                              </div>
                            )) : <p className="text-sm text-slate-500">No active holdings.</p>}
                          </div>
                        </div>
                      </div>
                      <div>
                        <p className="mb-3 text-sm font-semibold text-slate-200">Transaction history</p>
                        <div className="space-y-3">
                          {history.length ? history.map((item, index) => <UserHistoryRow key={`${item.type}-${item.recId}-${index}`} item={item} />) : <p className="text-sm text-slate-500">No history found for this wallet yet.</p>}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
}

export default function App() {
  const wallet = useWallet();
  const compatibility = useContractCompatibility();
  const connected = useMemo(() => Boolean(wallet.address), [wallet.address]);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!connected || !compatibility.ok) return;
    if (wallet.isAdmin && location.pathname !== "/admin") {
      navigate("/admin", { replace: true });
    }
    if (!wallet.isAdmin && location.pathname === "/admin") {
      navigate("/dashboard", { replace: true });
    }
  }, [compatibility.ok, connected, location.pathname, navigate, wallet.isAdmin]);

  async function handleConnect() {
    const address = await wallet.connect();
    return address;
  }

  return (
    <Shell address={wallet.address} isAdmin={wallet.isAdmin} onConnect={handleConnect}>
      {!compatibility.checking && !compatibility.ok && <ContractWarning error={compatibility.error} onRetry={compatibility.refresh} />}
      <Routes>
        <Route path="/" element={<Landing connect={handleConnect} connecting={wallet.connecting || compatibility.checking} address={wallet.address} error={wallet.error} compatible={compatibility.ok} isAdmin={wallet.isAdmin} />} />
        <Route path="/dashboard" element={connected && compatibility.ok && !wallet.isAdmin ? <DashboardPage address={wallet.address} sessionKey={wallet.sessionKey} /> : <Navigate to={connected && wallet.isAdmin ? "/admin" : "/"} replace />} />
        <Route path="/marketplace" element={compatibility.ok && !wallet.isAdmin ? <MarketplacePage address={wallet.address} sessionKey={wallet.sessionKey} /> : <Navigate to={connected && wallet.isAdmin ? "/admin" : "/"} replace />} />
        <Route path="/admin" element={connected && compatibility.ok && wallet.isAdmin ? <AdminPage address={wallet.address} sessionKey={wallet.sessionKey} /> : <Navigate to={connected ? "/dashboard" : "/"} replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}
