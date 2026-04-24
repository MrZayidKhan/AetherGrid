import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes } from "react-router-dom";
import { LoaderCircle, ShoppingCart, Wallet } from "lucide-react";
import { connectWallet, getConfiguredChain, getSignerContract, shortChainLabel, toWei } from "./lib/contract";
import { useRecData } from "./hooks/useRecData";

const PLANTS = [
  { id: "jaipur", name: "Jaipur Solar Park", location: "Rajasthan, IN" },
  { id: "kutch", name: "Kutch Solar Array", location: "Gujarat, IN" },
  { id: "tehri", name: "Tehri Hydro Station", location: "Uttarakhand, IN" }
];

const ADMIN_ADDRESSES = (import.meta.env.VITE_ADMIN_ADDRESSES || "")
  .split(",")
  .map((value) => value.trim().toLowerCase())
  .filter(Boolean);

function shortAddress(address) {
  return address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "Not connected";
}

function Shell({ wallet, onConnect, children }) {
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
          <button className="button-primary" onClick={onConnect}><Wallet size={16} />{wallet ? shortAddress(wallet) : "Connect Wallet"}</button>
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
    </section>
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
    <section className="glass rounded-xl p-6">
      <h1 className="text-2xl font-extrabold">Mint REC</h1>
      <p className="text-sm text-slate-400">Step {step} of 3</p>
      {step === 1 && <select className="input mt-3" value={plantId} onChange={(event) => setPlantId(event.target.value)}>{PLANTS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>}
      {step === 2 && <input className="input mt-3" type="number" min="1" value={energyAmount} onChange={(event) => setEnergyAmount(event.target.value)} />}
      {step === 3 && <p className="mt-3 text-sm text-slate-300">Plant: {plant.name} | Location(auto): {plant.location} | Energy: {energyAmount} MWh | Timestamp: block timestamp</p>}
      <div className="mt-4 flex gap-2">
        <button className="button-ghost" disabled={step === 1} onClick={() => setStep((prev) => prev - 1)}>Back</button>
        {step < 3 ? <button className="button-primary" onClick={() => setStep((prev) => prev + 1)}>Next</button> : <button className="button-primary" disabled={busy} onClick={mint}>{busy ? <LoaderCircle className="animate-spin" size={16} /> : "Mint"}</button>}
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
    <section className="space-y-5">
      <h1 className="text-3xl font-extrabold">Marketplace</h1>
      <div className="glass rounded-xl p-5">
        <h2 className="mb-2 font-bold">List My RECs</h2>
        <div className="flex flex-wrap gap-2">
          {userRecs.filter((rec) => !rec.listed).map((rec) => (
            <button key={rec.tokenId} className="button-ghost" onClick={() => list(rec.tokenId)}>List REC #{rec.tokenId}</button>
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
    <section className="space-y-4">
      <h1 className="text-3xl font-extrabold">Admin Dashboard</h1>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="glass rounded-xl p-5">Total RECs minted: {adminStats?.totalMinted ?? 0}</div>
        <div className="glass rounded-xl p-5">Total RECs sold: {adminStats?.totalSold ?? 0}</div>
        <div className="glass rounded-xl p-5">Total volume: {adminStats?.totalVolumeEth ?? "0"} ETH</div>
      </div>
      <div className="glass rounded-xl p-5">
        <h2 className="mb-2 font-bold">Users and REC counts</h2>
        {(adminStats?.users || []).map((item) => <p key={item.address} className="text-sm">{shortAddress(item.address)} - {item.recCount}</p>)}
      </div>
      <div className="glass rounded-xl p-5">
        <h2 className="mb-2 font-bold">Transaction history</h2>
        {txHistory.map((tx, index) => <p key={`${tx.tokenId}-${index}`} className="text-sm">REC #{tx.tokenId}: {shortAddress(tx.seller)} {"->"} {shortAddress(tx.buyer)} ({tx.priceEth} ETH)</p>)}
      </div>
    </section>
  );
}

export default function App() {
  const [wallet, setWallet] = useState("");
  const [error, setError] = useState("");
  const { userRecs, marketRecs, adminStats, txHistory, loading, error: dataError, refresh } = useRecData(wallet);

  async function handleConnect() {
    try {
      setWallet(await connectWallet());
      setError("");
    } catch (connectError) {
      setError(connectError.message);
    }
  }

  useEffect(() => {
    if (!window.ethereum) return undefined;
    const onAccounts = (accounts) => setWallet(accounts[0] || "");
    const onChainChange = () => refresh();
    window.ethereum.on("accountsChanged", onAccounts);
    window.ethereum.on("chainChanged", onChainChange);
    return () => {
      window.ethereum.removeListener("accountsChanged", onAccounts);
      window.ethereum.removeListener("chainChanged", onChainChange);
    };
  }, [refresh]);

  const appContext = useMemo(
    () => ({ wallet, userRecs, marketRecs, refresh }),
    [wallet, userRecs, marketRecs, refresh]
  );

  return (
    <Shell wallet={wallet} onConnect={handleConnect}>
      {(error || dataError) && <div className="mb-3 rounded-xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error || dataError}</div>}
      {loading && <div className="mb-3 text-sm text-slate-300">Loading on-chain data...</div>}
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard {...appContext} />} />
        <Route path="/producer" element={<Producer refresh={refresh} />} />
        <Route path="/marketplace" element={<Marketplace {...appContext} />} />
        <Route path="/admin" element={<AdminPage wallet={wallet} adminStats={adminStats} txHistory={txHistory} />} />
      </Routes>
    </Shell>
  );
}
