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
      <header className="border-b border-white/10 bg-slate-950/65">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link to="/dashboard" className="font-extrabold text-white">AetherGrid</Link>
          <nav className="flex gap-2">
            {["/dashboard", "/producer", "/marketplace", "/admin"].map((path) => (
              <NavLink key={path} to={path} className={({ isActive }) => `rounded-md px-3 py-2 text-sm ${isActive ? "bg-white/10 text-white" : "text-slate-300"}`}>
                {path === "/producer" ? "Mint" : path.replace("/", "").replace("dashboard", "Dashboard").replace("marketplace", "Marketplace").replace("admin", "Admin")}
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
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}

function Dashboard({ wallet, userRecs }) {
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-extrabold">My Dashboard</h1>
      <p className="text-slate-400">Connected: {shortAddress(wallet)} ({shortChainLabel(getConfiguredChain().chainId)})</p>
      {!userRecs.length && <div className="glass rounded-xl p-5">No RECs owned by this wallet.</div>}
      <div className="grid gap-4 md:grid-cols-2">
        {userRecs.map((rec) => (
          <article key={rec.tokenId} className="glass rounded-xl p-5">
            <p className="text-lg font-bold">REC #{rec.tokenId}</p>
            <p>{rec.energyAmount} MWh</p>
            <p className="text-sm text-slate-400">{rec.location}</p>
            <p className="text-sm">{rec.listed ? "Listed" : "Unlisted"}</p>
          </article>
        ))}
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

function Producer({ refresh }) {
  const [step, setStep] = useState(1);
  const [plantId, setPlantId] = useState(PLANTS[0].id);
  const [energyAmount, setEnergyAmount] = useState("10");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const plant = PLANTS.find((item) => item.id === plantId);

  async function mint() {
    setBusy(true);
    setStatus("");
    try {
      const contract = await getSignerContract();
      const tx = await contract.mintREC(Number(energyAmount), plant.location);
      await tx.wait();
      await refresh();
      setStatus("REC minted successfully.");
    } catch (error) {
      setStatus(error.message);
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
      {!!status && <p className="mt-2 text-sm">{status}</p>}
    </section>
  );
}

function Marketplace({ wallet, userRecs, marketRecs, refresh }) {
  async function buy(tokenId, priceEth) {
    const contract = await getSignerContract();
    const tx = await contract.buyREC(tokenId, { value: toWei(priceEth) });
    await tx.wait();
    await refresh();
  }

  async function list(tokenId) {
    const value = window.prompt("Listing price in ETH", "0.01");
    if (!value) return;
    const contract = await getSignerContract();
    const tx = await contract.listREC(tokenId, toWei(value));
    await tx.wait();
    await refresh();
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
        </div>
      </div>
      {!marketRecs.length && <div className="glass rounded-xl p-5">No listed RECs right now.</div>}
      <div className="grid gap-4 md:grid-cols-2">
        {marketRecs.map((rec) => (
          <article key={rec.tokenId} className="glass rounded-xl p-5">
            <p className="font-bold">REC #{rec.tokenId}</p>
            <p>{rec.energyAmount} MWh</p>
            <p>{rec.location}</p>
            <p className="text-sm">Ask: {rec.listing?.priceEth} ETH</p>
            <button className="button-primary mt-3" disabled={!wallet || wallet.toLowerCase() === rec.owner.toLowerCase()} onClick={() => buy(rec.tokenId, rec.listing.priceEth)}><ShoppingCart size={16} />Buy</button>
          </article>
        ))}
      </div>
    </section>
  );
}

function AdminPage({ wallet, adminStats, txHistory }) {
  const isAdmin = wallet && ADMIN_ADDRESSES.includes(wallet.toLowerCase());
  if (!isAdmin) return <div className="glass rounded-xl p-5">Access denied. Admin wallet required.</div>;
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
    if (!window.ethereum) return undefined;
    const onAccounts = (accounts) => {
      setWallet(accounts[0] || "");
    };
    window.ethereum.on("accountsChanged", onAccounts);
    window.ethereum.on("chainChanged", onChainChange);
    return () => {
      window.ethereum.removeListener("accountsChanged", onAccounts);
      window.ethereum.removeListener("chainChanged", onChainChange);
    };
  }, [refresh]);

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
