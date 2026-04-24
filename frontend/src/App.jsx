import { useMemo, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { Activity, BadgeCheck, CircleDollarSign, Gauge, History, LoaderCircle, ShoppingCart, Shield, Wallet, Zap } from "lucide-react";
import { connectWallet, getConfiguredChain, isAdminAddress, shortChainLabel } from "./lib/contract";
import { buyREC, listREC, mintREC, useAdminAnalytics, useMarketplaceRECs, useUserRECs } from "./hooks/useAetherGrid";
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
    <div className="min-h-screen bg-[#050816] text-slate-100">
      <div className="fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.22),transparent_28%),radial-gradient(circle_at_top_right,rgba(168,85,247,0.2),transparent_30%),linear-gradient(180deg,#040816_0%,#091021_48%,#040816_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:42px_42px]" />
      </div>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/70 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-[linear-gradient(135deg,#22d3ee,#6366f1,#d946ef)] text-white shadow-neon"><Zap size={20} /></span>
            <div>
              <p className="text-lg font-extrabold text-white">AetherGrid</p>
              <p className="text-xs text-slate-400">REC marketplace</p>
            </div>
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {nav.map(([label, path, Icon]) => <NavLink key={path} to={path} className={({ isActive }) => `flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold ${isActive ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}><Icon size={16} />{label}</NavLink>)}
          </nav>
          <button className="button-primary min-w-[170px]" onClick={onConnect}><Wallet size={16} />{address ? shortAddress(address) : "Connect Wallet"}</button>
        </div>
      </header>
      {children}
    </div>
  );
}

function Status({ children }) {
  return <span className="status-pill border-white/10 bg-white/5 text-slate-300">{children}</span>;
}

function Card({ title, children, actions }) {
  return <section className="glass rounded-xl p-5"><div className="mb-4 flex items-center justify-between gap-4"><h2 className="text-xl font-extrabold text-white">{title}</h2>{actions}</div>{children}</section>;
}

function Landing({ connect, connecting, address, error }) {
  const navigate = useNavigate();
  async function handleStart() {
    const next = await connect();
    if (!next) return;
    navigate(isAdminAddress(next) ? "/admin" : "/dashboard");
  }

  return (
    <div className="mx-auto grid min-h-[calc(100vh-76px)] max-w-7xl items-center gap-10 px-4 py-12 lg:grid-cols-[1.15fr_0.85fr]">
      <div>
        <Status>{shortChainLabel(getConfiguredChain().chainId)} contract-first REC flow</Status>
        <h1 className="mt-6 max-w-4xl text-5xl font-extrabold leading-tight tracking-tight text-white md:text-7xl">Mint, list, and buy REC lots directly from the smart contract.</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">AetherGrid now treats the contract as the single source of truth. User inventory, listings, and admin statistics come straight from chain reads, with no critical Supabase dependency.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button className="button-primary" onClick={handleStart} disabled={connecting}>{connecting ? <LoaderCircle className="animate-spin" size={16} /> : <Wallet size={16} />}Connect and continue</button>
          <Link to="/marketplace" className="button-ghost">Open marketplace</Link>
        </div>
        {address && <p className="mt-4 text-sm text-cyan-300">Connected wallet: {shortAddress(address)}</p>}
        {error && <p className="mt-3 text-sm text-rose-300">{error}</p>}
      </div>
      <div className="glass rounded-2xl p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <Metric icon={BadgeCheck} label="Mint path" value="Any wallet" detail="No producer-only gate" />
          <Metric icon={ShoppingCart} label="Market path" value="Direct buy" detail="Listed lots settle on-chain" />
          <Metric icon={Gauge} label="Dashboard" value="User-scoped" detail="Shows only wallet-owned RECs" />
          <Metric icon={Shield} label="Admin routing" value="Frontend allowlist" detail="VITE_ADMIN_ADDRESSES controls /admin" />
        </div>
      </div>
    </div>
  );
}

function Metric({ icon: Icon, label, value, detail }) {
  return <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5"><span className="rounded-md bg-white/10 p-3 text-cyan-300 inline-flex"><Icon size={18} /></span><p className="mt-4 text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p><p className="mt-2 text-xl font-extrabold text-white">{value}</p><p className="mt-2 text-sm text-slate-400">{detail}</p></div>;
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
      setAction("REC minted.");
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
      <div className="mb-8"><h1 className="text-4xl font-extrabold text-white">My Dashboard</h1><p className="mt-3 text-slate-400">Only REC lots owned by {shortAddress(address)} are shown here.</p></div>
      <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <Card title="Mint REC">
          <label className="block text-sm font-semibold text-slate-300">Energy (MWh)</label>
          <input className="input mt-2" type="number" min="1" value={energy} onChange={(e) => setEnergy(e.target.value)} />
          <button className="button-primary mt-4 w-full" onClick={handleMint}>Mint REC</button>
          {action && <p className="mt-3 text-sm text-slate-300">{action}</p>}
        </Card>
        <Card title="Owned RECs" actions={<button className="button-ghost" onClick={refresh}>{loading ? <LoaderCircle className="animate-spin" size={16} /> : "Refresh"}</button>}>
          {error && <p className="mb-4 text-sm text-rose-300">{error}</p>}
          {!recs.length && !loading && <p className="text-slate-400">No RECs owned yet.</p>}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {recs.map((rec) => <article key={rec.id} className="rounded-xl border border-white/10 bg-white/[0.04] p-4"><div className="flex items-center justify-between"><p className="font-extrabold text-white">REC #{rec.id}</p><Status>{rec.isListed ? "Listed" : "Owned"}</Status></div><p className="mt-3 text-2xl font-extrabold text-cyan-300">{rec.energy} MWh</p><p className="mt-2 text-sm text-slate-400">Minted {formatDate(rec.mintedAt)}</p>{rec.isListed ? <p className="mt-3 text-sm text-emerald-300">Ask: {rec.priceEth} ETH</p> : <div className="mt-4 space-y-3"><input className="input" placeholder="ETH price" value={price[rec.id] || ""} onChange={(e) => setPrice((prev) => ({ ...prev, [rec.id]: e.target.value }))} /><button className="button-primary w-full" onClick={() => handleList(rec.id)}>List REC</button></div>}</article>)}
          </div>
        </Card>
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
      <div className="mb-8"><h1 className="text-4xl font-extrabold text-white">Marketplace</h1><p className="mt-3 text-slate-400">Only listed REC lots are displayed here.</p></div>
      <Card title="Listed RECs" actions={<button className="button-ghost" onClick={refresh}>{loading ? <LoaderCircle className="animate-spin" size={16} /> : "Refresh"}</button>}>
        {error && <p className="mb-4 text-sm text-rose-300">{error}</p>}
        {action && <p className="mb-4 text-sm text-slate-300">{action}</p>}
        {!recs.length && !loading && <p className="text-slate-400">No listed RECs found.</p>}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {recs.map((rec) => <article key={rec.id} className="rounded-xl border border-white/10 bg-white/[0.04] p-4"><div className="flex items-center justify-between"><p className="font-extrabold text-white">REC #{rec.id}</p><Status>{shortAddress(rec.owner)}</Status></div><p className="mt-3 text-2xl font-extrabold text-cyan-300">{rec.energy} MWh</p><p className="mt-2 text-sm text-slate-400">Listed at {rec.priceEth} ETH</p><button className="button-primary mt-4 w-full" disabled={!address || address.toLowerCase() === rec.owner.toLowerCase()} onClick={() => handleBuy(rec)}>Buy REC</button></article>)}
        </div>
      </Card>
    </div>
  );
}

function AdminPage({ address }) {
  const enabled = isAdminAddress(address);
  const { stats, userCounts, history, loading, error, refresh } = useAdminAnalytics(enabled);
  if (!enabled) return <Navigate to="/dashboard" replace />;
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-8"><h1 className="text-4xl font-extrabold text-white">Admin Dashboard</h1><p className="mt-3 text-slate-400">Chain-derived analytics for demo oversight.</p></div>
      <div className="grid gap-4 md:grid-cols-3"><Metric icon={BadgeCheck} label="Total minted" value={String(stats.totalMinted)} detail="All REC lots" /><Metric icon={ShoppingCart} label="Total sold" value={String(stats.totalSold)} detail="Completed purchases" /><Metric icon={CircleDollarSign} label="Total volume" value={`${stats.totalVolumeEth} ETH`} detail="On-chain market volume" /></div>
      <div className="mt-6 grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <Card title="Per-user REC counts" actions={<button className="button-ghost" onClick={refresh}>{loading ? <LoaderCircle className="animate-spin" size={16} /> : "Refresh"}</button>}>
          {error && <p className="mb-4 text-sm text-rose-300">{error}</p>}
          <div className="space-y-3">{userCounts.map((user) => <div key={user.address} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3"><span className="text-sm text-slate-300">{shortAddress(user.address)}</span><span className="font-extrabold text-white">{user.count}</span></div>)}</div>
        </Card>
        <Card title="Mint history">
          <div className="space-y-3">{history.map((rec) => <div key={rec.id} className="rounded-xl border border-white/10 bg-white/[0.04] p-4"><p className="font-extrabold text-white">REC #{rec.id}</p><p className="mt-1 text-sm text-slate-400">Owner {shortAddress(rec.owner)} • {rec.energy} MWh • {formatDate(rec.mintedAt)}</p></div>)}</div>
        </Card>
      </div>
    </div>
  );
}

export default function App() {
  const wallet = useWallet();
  const connected = useMemo(() => Boolean(wallet.address), [wallet.address]);

  async function handleConnect() {
    const address = await wallet.connect();
    return address;
  }

  return (
    <Shell address={wallet.address} onConnect={handleConnect}>
      <Routes>
        <Route path="/" element={<Landing connect={handleConnect} connecting={wallet.connecting} address={wallet.address} error={wallet.error} />} />
        <Route path="/dashboard" element={connected ? <DashboardPage address={wallet.address} /> : <Navigate to="/" replace />} />
        <Route path="/marketplace" element={<MarketplacePage address={wallet.address} />} />
        <Route path="/admin" element={connected ? <AdminPage address={wallet.address} /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}
