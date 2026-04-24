import { useMemo, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  CircleDollarSign,
  Gauge,
  LoaderCircle,
  ShoppingCart,
  Shield,
  Wallet,
  Zap
} from "lucide-react";
import { connectWallet, getConfiguredChain, isAdminAddress, shortChainLabel } from "./lib/contract";
import { buyREC, listREC, mintREC, useAdminAnalytics, useContractCompatibility, useMarketplaceRECs, useUserRECs } from "./hooks/useAetherGrid";
import { useWallet } from "./hooks/useWallet";
import "./styles.css";

function shortAddress(address) {
  return address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "Not connected";
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : "Pending";
}

function Shell({ address, onConnect, children }) {
  const nav = [
    ["Dashboard", "/dashboard", Gauge],
    ["Marketplace", "/marketplace", ShoppingCart],
    ["Admin", "/admin", Shield]
  ];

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
              <NavLink key={path} to={path} className={({ isActive }) => `flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold ${isActive ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}>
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

function Badge({ children, tone = "default" }) {
  const tones = {
    default: "border-white/10 bg-white/5 text-slate-300",
    success: "border-emerald-400/20 bg-emerald-500/10 text-emerald-300",
    danger: "border-rose-400/20 bg-rose-500/10 text-rose-300",
    accent: "border-cyan-400/20 bg-cyan-500/10 text-cyan-300"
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

function Landing({ connect, connecting, address, error, compatible }) {
  const navigate = useNavigate();
  async function handleStart() {
    const next = await connect();
    if (!next) return;
    navigate(isAdminAddress(next) ? "/admin" : "/dashboard");
  }

  return (
    <div className="mx-auto grid min-h-[calc(100vh-76px)] max-w-7xl items-center gap-8 px-4 py-12 lg:grid-cols-[1.1fr_0.9fr]">
      <div>
        <Badge tone="accent">{shortChainLabel(getConfiguredChain().chainId)} contract-first REC market</Badge>
        <h1 className="mt-6 max-w-4xl text-5xl font-extrabold leading-tight tracking-tight text-white md:text-7xl">Trade Renewable Energy Credits with a real product feel.</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">AetherGrid gives each user a wallet-scoped REC inventory, a live marketplace for listed lots, and an admin view for market oversight. Reads come directly from the contract, so the UI stays consistent with on-chain state.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button className="button-primary" onClick={handleStart} disabled={connecting || !compatible}>{connecting ? <LoaderCircle className="animate-spin" size={16} /> : <Wallet size={16} />}Connect and continue</button>
          <Link to="/marketplace" className="button-ghost">Browse market<ArrowRight size={16} /></Link>
        </div>
        {address && <p className="mt-4 text-sm text-cyan-300">Connected wallet: {shortAddress(address)}</p>}
        {error && <p className="mt-3 text-sm text-rose-300">{error}</p>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <MetricCard label="Minting" value="Wallet-signed" detail="Any connected user can mint a REC lot." />
        <MetricCard label="Settlement" value="Direct purchase" detail="Listed lots are bought straight from the contract." />
        <MetricCard label="Dashboard" value="User-scoped" detail="Only wallet-owned RECs appear in the dashboard." />
        <MetricCard label="Admin" value="Allowlisted" detail="Admin wallets are controlled by VITE_ADMIN_ADDRESSES." />
      </div>
    </div>
  );
}

function DashboardPage({ address }) {
  const { recs, loading, error, refresh } = useUserRECs(address);
  const [energy, setEnergy] = useState("100");
  const [price, setPrice] = useState({});
  const [action, setAction] = useState("");

  async function handleMint() {
    setAction("Minting REC...");
    try {
      await mintREC(Number(energy));
      setEnergy("100");
      await refresh();
      setAction("REC minted successfully.");
    } catch (err) {
      setAction(err?.message || String(err));
    }
  }

  async function handleList(recId) {
    setAction(`Listing REC #${recId}...`);
    try {
      await listREC(recId, price[recId] || "0.01");
      await refresh();
      setAction(`REC #${recId} listed.`);
    } catch (err) {
      setAction(err?.message || String(err));
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-4xl font-extrabold text-white">My REC Inventory</h1>
          <p className="mt-3 max-w-2xl text-slate-400">Wallet {shortAddress(address)} owns the REC lots shown below. Mint new inventory or list existing lots for sale.</p>
        </div>
        <Badge>{shortChainLabel(getConfiguredChain().chainId)}</Badge>
      </div>
      <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <Panel title="Mint REC" subtitle="Create a new REC lot with a single energy input.">
          <label className="text-sm font-semibold text-slate-300">Energy (MWh)</label>
          <input className="input mt-2" type="number" min="1" value={energy} onChange={(e) => setEnergy(e.target.value)} />
          <button className="button-primary mt-4 w-full" onClick={handleMint}>Mint REC</button>
          {action && <p className="mt-3 text-sm text-slate-300">{action}</p>}
        </Panel>
        <Panel title="Owned RECs" subtitle="Only user-owned RECs are visible here." action={<button className="button-ghost" onClick={refresh}>{loading ? <LoaderCircle className="animate-spin" size={16} /> : "Refresh"}</button>}>
          {error && <p className="mb-4 text-sm text-rose-300">{error}</p>}
          {!recs.length && !loading && <p className="text-slate-400">No RECs owned yet.</p>}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {recs.map((rec) => (
              <article key={rec.id} className="rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-glass">
                <div className="flex items-center justify-between gap-3"><p className="font-extrabold text-white">REC #{rec.id}</p><Badge tone={rec.isListed ? "accent" : "success"}>{rec.isListed ? "Listed" : "Owned"}</Badge></div>
                <p className="mt-4 text-3xl font-extrabold text-cyan-300">{rec.energy} MWh</p>
                <p className="mt-2 text-sm text-slate-400">Minted {formatDate(rec.mintedAt)}</p>
                {rec.isListed ? (
                  <div className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-sm text-emerald-200">Ask price: {rec.priceEth} ETH</div>
                ) : (
                  <div className="mt-5 space-y-3">
                    <input className="input" placeholder="ETH price" value={price[rec.id] || ""} onChange={(e) => setPrice((prev) => ({ ...prev, [rec.id]: e.target.value }))} />
                    <button className="button-primary w-full" onClick={() => handleList(rec.id)}>List REC</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function MarketplacePage({ address }) {
  const { recs, loading, error, refresh } = useMarketplaceRECs();
  const [action, setAction] = useState("");

  async function handleBuy(rec) {
    setAction(`Buying REC #${rec.id}...`);
    try {
      await buyREC(rec.id, rec.priceWei);
      await refresh();
      setAction(`REC #${rec.id} bought.`);
    } catch (err) {
      setAction(err?.message || String(err));
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-4xl font-extrabold text-white">Marketplace</h1>
          <p className="mt-3 max-w-2xl text-slate-400">Only listed REC lots are shown here. Buyers can purchase directly from the seller through the contract.</p>
        </div>
        <Badge tone="accent">Live Market</Badge>
      </div>
      <Panel title="Listed RECs" subtitle="Fresh on-chain marketplace inventory." action={<button className="button-ghost" onClick={refresh}>{loading ? <LoaderCircle className="animate-spin" size={16} /> : "Refresh"}</button>}>
        {error && <p className="mb-4 text-sm text-rose-300">{error}</p>}
        {action && <p className="mb-4 text-sm text-slate-300">{action}</p>}
        {!recs.length && !loading && <p className="text-slate-400">No listed RECs found.</p>}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {recs.map((rec) => (
            <article key={rec.id} className="rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-glass">
              <div className="flex items-center justify-between gap-3"><p className="font-extrabold text-white">REC #{rec.id}</p><Badge tone="accent">{shortAddress(rec.owner)}</Badge></div>
              <p className="mt-4 text-3xl font-extrabold text-cyan-300">{rec.energy} MWh</p>
              <p className="mt-2 text-sm text-slate-400">Listed at {rec.priceEth} ETH</p>
              <button className="button-primary mt-5 w-full" disabled={!address || address.toLowerCase() === rec.owner.toLowerCase()} onClick={() => handleBuy(rec)}>Buy REC</button>
            </article>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function AdminPage({ address }) {
  const enabled = isAdminAddress(address);
  const { stats, userCounts, history, loading, error, refresh } = useAdminAnalytics(enabled);
  if (!enabled) return <Navigate to="/dashboard" replace />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-4xl font-extrabold text-white">Admin Dashboard</h1>
          <p className="mt-3 max-w-2xl text-slate-400">Chain-derived market visibility for admin wallets.</p>
        </div>
        <Badge tone="accent">Admin</Badge>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Total minted" value={String(stats.totalMinted)} detail="All REC lots" />
        <MetricCard label="Total sold" value={String(stats.totalSold)} detail="Completed purchases" />
        <MetricCard label="Total volume" value={`${stats.totalVolumeEth} ETH`} detail="Market volume" />
      </div>
      <div className="mt-6 grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <Panel title="Per-user REC counts" action={<button className="button-ghost" onClick={refresh}>{loading ? <LoaderCircle className="animate-spin" size={16} /> : "Refresh"}</button>}>
          {error && <p className="mb-4 text-sm text-rose-300">{error}</p>}
          <div className="space-y-3">
            {userCounts.map((user) => <div key={user.address} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3"><span className="text-sm text-slate-300">{shortAddress(user.address)}</span><span className="font-extrabold text-white">{user.count}</span></div>)}
          </div>
        </Panel>
        <Panel title="Mint history">
          <div className="space-y-3">
            {history.map((rec) => <div key={rec.id} className="rounded-xl border border-white/10 bg-white/[0.04] p-4"><p className="font-extrabold text-white">REC #{rec.id}</p><p className="mt-1 text-sm text-slate-400">Owner {shortAddress(rec.owner)} • {rec.energy} MWh • {formatDate(rec.mintedAt)}</p></div>)}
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

  async function handleConnect() {
    const address = await wallet.connect();
    return address;
  }

  return (
    <Shell address={wallet.address} onConnect={handleConnect}>
      {!compatibility.checking && !compatibility.ok && <ContractWarning error={compatibility.error} onRetry={compatibility.refresh} />}
      <Routes>
        <Route path="/" element={<Landing connect={handleConnect} connecting={wallet.connecting || compatibility.checking} address={wallet.address} error={wallet.error} compatible={compatibility.ok} />} />
        <Route path="/dashboard" element={connected && compatibility.ok ? <DashboardPage address={wallet.address} /> : <Navigate to="/" replace />} />
        <Route path="/marketplace" element={compatibility.ok ? <MarketplacePage address={wallet.address} /> : <Navigate to="/" replace />} />
        <Route path="/admin" element={connected && compatibility.ok ? <AdminPage address={wallet.address} /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}


