import { useCallback, useMemo, useState } from "react";
import { Link, NavLink, Route, Routes } from "react-router-dom";
import { CircleDollarSign, LoaderCircle, RadioTower, ShieldCheck, ShoppingCart, Wallet } from "lucide-react";
import { getSignerContract, ROLES, toWei } from "./lib/contract";
import { PLANTS } from "./lib/plants";
import { useAdminAnalytics, useAetherGridRole, useMarketplaceRecs, useUserRecs } from "./hooks/useAetherGrid";
import { useWallet } from "./hooks/useWallet";

function shortAddress(address) {
  return address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "Not connected";
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : "—";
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

function Shell({ wallet, connecting, onConnect, networkLabel, children }) {
  return (
    <div className="min-h-screen bg-[#050816] text-slate-100">
      <header className="border-b border-white/10 bg-slate-950/65">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link to="/dashboard" className="font-extrabold text-white">AetherGrid</Link>
          <nav className="flex gap-2">
            {[
              ["Dashboard", "/dashboard"],
              ["Mint", "/producer"],
              ["Marketplace", "/marketplace"],
              ["Admin", "/admin"]
            ].map(([label, path]) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-sm ${isActive ? "bg-white/10 text-white" : "text-slate-300"}`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <div className="hidden rounded-md border border-white/10 bg-white/5 px-3 py-2 text-right md:block">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Network</p>
              <p className="text-sm font-semibold text-cyan-300">{networkLabel}</p>
            </div>
            <button className="button-primary min-w-[164px]" onClick={onConnect} disabled={connecting}>
              <Wallet size={17} />
              {connecting ? "Connecting..." : wallet ? shortAddress(wallet) : "Connect Wallet"}
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}

function DashboardPage({ wallet }) {
  const { recs, loading, error, refresh } = useUserRecs(wallet);
  const { role } = useAetherGridRole(wallet);
  const [busyToken, setBusyToken] = useState(null);
  const [message, setMessage] = useState("");

  const list = useCallback(async (tokenId) => {
    const priceEth = window.prompt("Listing price in ETH", "0.01");
    if (!priceEth) return;
    setBusyToken(tokenId);
    setMessage("");
    try {
      const contract = await getSignerContract();
      const tx = await contract.listREC(tokenId, toWei(priceEth));
      await tx.wait();
      await refresh();
      setMessage(`Listed REC #${tokenId}.`);
    } catch (err) {
      setMessage(err?.shortMessage || err?.message || String(err));
    } finally {
      setBusyToken(null);
    }
  }, [refresh]);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">My Dashboard</h1>
        <button className="button-ghost" onClick={refresh} disabled={!wallet || loading}>
          {loading ? <LoaderCircle className="animate-spin" size={16} /> : null}Refresh
        </button>
      </div>

      {!wallet && <div className="glass rounded-xl p-5">Connect a wallet to see your RECs.</div>}
      {error && <div className="glass rounded-xl border border-rose-400/20 bg-rose-500/10 p-5 text-rose-200">{error}</div>}
      {message && <div className="glass rounded-xl p-5">{message}</div>}
      {wallet && !loading && !recs.length && <div className="glass rounded-xl p-5">No RECs owned by this wallet.</div>}

      <div className="grid gap-4 md:grid-cols-2">
        {recs.map((rec) => (
          <article key={rec.tokenId} className="glass rounded-xl p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-lg font-bold">REC #{rec.tokenId}</p>
              <StatusPill tone={rec.listed ? "accent" : "default"}>{rec.listed ? "Listed" : "Unlisted"}</StatusPill>
            </div>
            <p className="mt-3 text-2xl font-extrabold">{rec.energyAmount} MWh</p>
            <p className="mt-1 text-sm text-slate-400">{rec.location}</p>
            <p className="mt-2 text-xs text-slate-500">Minted: {formatDate(rec.timestamp)}</p>
            {rec.listing?.active && (
              <p className="mt-3 text-sm font-semibold text-cyan-200">Ask: {rec.listing.priceEth} ETH</p>
            )}
            <div className="mt-5 flex gap-3">
              <button
                className="button-ghost"
                disabled={!wallet || role === ROLES.NONE || rec.listed || busyToken === rec.tokenId}
                onClick={() => list(rec.tokenId)}
              >
                <CircleDollarSign size={17} /> List
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function ProducerPage({ wallet }) {
  const { role, loading: roleLoading, registerProducer } = useAetherGridRole(wallet);
  const { refresh: refreshUser } = useUserRecs(wallet);

  const [step, setStep] = useState(1);
  const [plantId, setPlantId] = useState(PLANTS[0]?.id || "");
  const [energyAmount, setEnergyAmount] = useState("10");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const plant = useMemo(() => PLANTS.find((p) => p.id === plantId), [plantId]);

  const canMint = wallet && (role === ROLES.PRODUCER || role === ROLES.ADMIN);

  const mint = useCallback(async () => {
    if (!plant) return;
    setBusy(true);
    setMessage("");
    try {
      const contract = await getSignerContract();
      const tx = await contract.mintREC(Number(energyAmount), plant.location);
      await tx.wait();
      await refreshUser();
      setMessage("REC minted.");
      setStep(1);
      setEnergyAmount("10");
    } catch (err) {
      setMessage(err?.shortMessage || err?.message || String(err));
    } finally {
      setBusy(false);
    }
  }, [energyAmount, plant, refreshUser]);

  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-extrabold">Mint RECs</h1>
      {!wallet && <div className="glass rounded-xl p-5">Connect a wallet to mint.</div>}

      {wallet && role === ROLES.NONE && (
        <div className="glass rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-extrabold text-white">Producer role required</p>
              <p className="mt-1 text-sm text-slate-400">Register this wallet as a PRODUCER to mint RECs.</p>
            </div>
            <button className="button-primary" onClick={registerProducer} disabled={roleLoading}>
              <ShieldCheck size={17} /> Register as Producer
            </button>
          </div>
        </div>
      )}

      <div className="glass rounded-xl p-6">
        <div className="flex items-center justify-between gap-3">
          <StatusPill tone="accent">Step {step} of 3</StatusPill>
          {plant?.location ? <StatusPill tone="default">{plant.location}</StatusPill> : null}
        </div>

        {step === 1 && (
          <div className="mt-6 space-y-4">
            <p className="text-lg font-extrabold">Step 1: Select plant</p>
            <select className="input" value={plantId} onChange={(e) => setPlantId(e.target.value)}>
              {PLANTS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
            <button className="button-primary" onClick={() => setStep(2)} disabled={!plantId}>
              <RadioTower size={17} /> Continue
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 space-y-4">
            <p className="text-lg font-extrabold">Step 2: Enter energy</p>
            <input className="input" inputMode="decimal" value={energyAmount} onChange={(e) => setEnergyAmount(e.target.value)} placeholder="MWh" />
            <div className="flex gap-3">
              <button className="button-ghost" onClick={() => setStep(1)}>Back</button>
              <button className="button-primary" onClick={() => setStep(3)} disabled={!Number(energyAmount) || Number(energyAmount) <= 0}>
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-6 space-y-4">
            <p className="text-lg font-extrabold">Step 3: Mint</p>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Plant</p>
                <p className="mt-2 text-sm font-semibold text-white">{plant?.label}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Energy</p>
                <p className="mt-2 text-sm font-semibold text-white">{energyAmount} MWh</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button className="button-ghost" onClick={() => setStep(2)} disabled={busy}>Back</button>
              <button className="button-primary" onClick={mint} disabled={!canMint || busy}>
                {busy ? <LoaderCircle className="animate-spin" size={17} /> : <RadioTower size={17} />} Mint REC
              </button>
            </div>
            {message && <p className="text-sm text-slate-200">{message}</p>}
            {!canMint && wallet && role !== ROLES.NONE && <p className="text-sm text-amber-200">This wallet is not a PRODUCER/ADMIN.</p>}
          </div>
        )}
      </div>
    </section>
  );
}

function MarketplacePage({ wallet }) {
  const { role, registerBuyer } = useAetherGridRole(wallet);
  const { recs, loading, error, refresh } = useMarketplaceRecs();
  const { refresh: refreshUser } = useUserRecs(wallet);

  const [busyToken, setBusyToken] = useState(null);
  const [message, setMessage] = useState("");

  const buy = useCallback(async (tokenId, priceWei) => {
    setBusyToken(tokenId);
    setMessage("");
    try {
      const contract = await getSignerContract();
      const tx = await contract.buyREC(tokenId, { value: priceWei });
      await tx.wait();
      await Promise.all([refresh(), refreshUser()]);
      setMessage(`Purchased REC #${tokenId}.`);
    } catch (err) {
      setMessage(err?.shortMessage || err?.message || String(err));
    } finally {
      setBusyToken(null);
    }
  }, [refresh, refreshUser]);

  const list = useCallback(async (tokenId) => {
    const priceEth = window.prompt("Listing price in ETH", "0.01");
    if (!priceEth) return;
    setBusyToken(tokenId);
    setMessage("");
    try {
      const contract = await getSignerContract();
      const tx = await contract.listREC(tokenId, toWei(priceEth));
      await tx.wait();
      await Promise.all([refresh(), refreshUser()]);
      setMessage(`Listed REC #${tokenId}.`);
    } catch (err) {
      setMessage(err?.shortMessage || err?.message || String(err));
    } finally {
      setBusyToken(null);
    }
  }, [refresh, refreshUser]);

  const canBuy = wallet && role !== ROLES.NONE;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Marketplace</h1>
        <button className="button-ghost" onClick={refresh} disabled={loading}>
          {loading ? <LoaderCircle className="animate-spin" size={16} /> : null}Refresh
        </button>
      </div>

      {wallet && role === ROLES.NONE && (
        <div className="glass rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-extrabold text-white">Buyer role required</p>
              <p className="mt-1 text-sm text-slate-400">Register this wallet as a BUYER to purchase listed RECs.</p>
            </div>
            <button className="button-primary" onClick={registerBuyer}>
              <ShieldCheck size={17} /> Register as Buyer
            </button>
          </div>
        </div>
      )}

      {error && <div className="glass rounded-xl border border-rose-400/20 bg-rose-500/10 p-5 text-rose-200">{error}</div>}
      {message && <div className="glass rounded-xl p-5">{message}</div>}
      {!recs.length && !loading && <div className="glass rounded-xl p-5">No listed RECs right now.</div>}

      <div className="grid gap-4 md:grid-cols-2">
        {recs.map((rec) => {
          const isOwner = wallet && rec.owner?.toLowerCase() === wallet.toLowerCase();
          return (
            <article key={rec.tokenId} className="glass rounded-xl p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-lg font-bold">REC #{rec.tokenId}</p>
                <StatusPill tone="accent">{rec.listing?.priceEth} ETH</StatusPill>
              </div>
              <p className="mt-3 text-2xl font-extrabold">{rec.energyAmount} MWh</p>
              <p className="mt-1 text-sm text-slate-400">{rec.location}</p>
              <p className="mt-2 text-xs text-slate-500">Owner: {shortAddress(rec.owner)}</p>

              <div className="mt-5 flex gap-3">
                <button
                  className="button-primary flex-1"
                  disabled={!canBuy || isOwner || busyToken === rec.tokenId}
                  onClick={() => buy(rec.tokenId, rec.listing.priceWei)}
                >
                  {busyToken === rec.tokenId ? <LoaderCircle className="animate-spin" size={17} /> : <ShoppingCart size={17} />}
                  {isOwner ? "Owned" : "Buy"}
                </button>
                <button
                  className="button-ghost"
                  disabled={!wallet || !isOwner || rec.listed || busyToken === rec.tokenId}
                  onClick={() => list(rec.tokenId)}
                >
                  <CircleDollarSign size={17} /> List
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function AdminPage({ wallet }) {
  const configuredAdmins = useMemo(() => {
    const raw = String(import.meta.env.VITE_ADMIN_ADDRESSES || "");
    return raw
      .split(",")
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean);
  }, []);
  const isAdmin = wallet && configuredAdmins.includes(wallet.toLowerCase());

  const { stats, users, history, loading, error, refresh } = useAdminAnalytics(wallet);

  if (!isAdmin) {
    return <div className="glass rounded-xl p-5">Access denied. Admin wallet required.</div>;
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Admin Analytics</h1>
        <button className="button-ghost" onClick={refresh} disabled={loading}>
          {loading ? <LoaderCircle className="animate-spin" size={16} /> : null}Refresh
        </button>
      </div>
      {error && <div className="glass rounded-xl border border-rose-400/20 bg-rose-500/10 p-5 text-rose-200">{error}</div>}

      <div className="grid gap-4 md:grid-cols-3">
        <div className="glass rounded-xl p-5">
          <p className="text-sm text-slate-400">Total RECs minted</p>
          <p className="mt-2 text-3xl font-extrabold">{stats.totalMinted}</p>
        </div>
        <div className="glass rounded-xl p-5">
          <p className="text-sm text-slate-400">Total RECs sold</p>
          <p className="mt-2 text-3xl font-extrabold">{stats.totalSold}</p>
        </div>
        <div className="glass rounded-xl p-5">
          <p className="text-sm text-slate-400">Total volume traded</p>
          <p className="mt-2 text-3xl font-extrabold">{stats.totalVolumeEth} ETH</p>
        </div>
      </div>

      <section className="glass rounded-xl p-5">
        <h2 className="text-xl font-extrabold">Users</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {users.map((u) => (
            <div key={u.address} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <p className="text-sm font-semibold text-white">{shortAddress(u.address)}</p>
              <p className="mt-1 text-xs text-slate-500">{u.address}</p>
              <p className="mt-3 text-sm text-slate-200">REC count: <span className="font-bold">{u.count}</span></p>
            </div>
          ))}
        </div>
      </section>

      <section className="glass rounded-xl p-5">
        <h2 className="text-xl font-extrabold">Transaction history</h2>
        <div className="mt-4 space-y-3">
          {history.slice(0, 40).map((h, idx) => (
            <div key={`${h.tokenId}-${h.timestamp}-${idx}`} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-extrabold text-white">
                  {h.actionType === 0 ? "Mint" : h.actionType === 1 ? "List" : "Buy"} · REC #{h.tokenId}
                </p>
                <p className="text-sm text-slate-500">{formatDate(h.timestamp)}</p>
              </div>
              <p className="mt-2 text-sm text-slate-300">
                Actor: {shortAddress(h.actor)}
                {h.counterparty && h.counterparty !== "0x0000000000000000000000000000000000000000" ? ` → ${shortAddress(h.counterparty)}` : ""}
              </p>
              <p className="mt-1 text-sm text-slate-300">
                Amount: {h.actionType === 0 ? `${Number(h.amount)} MWh` : `${h.amountEth} ETH`}
              </p>
            </div>
          ))}
          {!history.length && !loading && <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4 text-slate-400">No history yet.</div>}
        </div>
      </section>
    </section>
  );
}

export default function App() {
  const wallet = useWallet();
  const { role } = useAetherGridRole(wallet.address);
  const roleLabel = role === ROLES.ADMIN ? "ADMIN" : role === ROLES.PRODUCER ? "PRODUCER" : role === ROLES.BUYER ? "BUYER" : "UNREGISTERED";

  return (
    <Shell
      wallet={wallet.address}
      connecting={wallet.connecting}
      onConnect={wallet.connect}
      networkLabel={`${wallet.networkLabel}${wallet.chainId ? ` · ${wallet.chainId}` : ""}`}
    >
      {wallet.error && (
        <div className="mb-4 rounded-xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-200">
          {wallet.error}
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400">Connected: <span className="font-semibold text-slate-200">{shortAddress(wallet.address)}</span></p>
        <StatusPill tone={role === ROLES.NONE ? "warning" : "success"}>{roleLabel}</StatusPill>
      </div>

      <Routes>
        <Route path="/" element={<DashboardPage wallet={wallet.address} />} />
        <Route path="/dashboard" element={<DashboardPage wallet={wallet.address} />} />
        <Route path="/producer" element={<ProducerPage wallet={wallet.address} />} />
        <Route path="/marketplace" element={<MarketplacePage wallet={wallet.address} />} />
        <Route path="/admin" element={<AdminPage wallet={wallet.address} />} />
      </Routes>
    </Shell>
  );
}
