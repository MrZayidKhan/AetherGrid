import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  Gauge,
  LoaderCircle,
  Leaf,
  MapPin,
  Shield,
  ShoppingCart,
  SunMedium,
  Wallet,
  Wind,
  X,
  Zap
} from "lucide-react";
import {
  buyREC,
  listREC,
  mintREC,
  retireREC,
  saveMintedRecMetadata,
  useAdminAnalytics,
  useContractCompatibility,
  useMarketplaceRECs,
  useUserPortfolio,
  validateMintDraft
} from "./hooks/useAetherGrid";
import { getConfiguredChain, isAdminAddress, shortChainLabel } from "./lib/contract";
import { useWallet } from "./hooks/useWallet";
import "./styles.css";

const LOCATION_OPTIONS = [
  "Rajasthan",
  "Tamil Nadu",
  "Maharashtra",
  "Gujarat",
  "Karnataka"
];

const PLANT_OPTIONS = [
  "Solar Ridge",
  "Wind Coast",
  "Hydro Vale",
  "BioLoop Park",
  "GeoPulse One"
];

const SOURCE_LABELS = {
  solar: "Solar",
  wind: "Wind",
  hydro: "Hydro",
  biomass: "Biomass",
  renewable: "Renewable",
  geothermal: "Geothermal"
};

const springSoft = {
  type: "spring",
  stiffness: 220,
  damping: 24,
  mass: 0.9
};

const springSnappy = {
  type: "spring",
  stiffness: 340,
  damping: 24,
  mass: 0.75
};

function shortAddress(address) {
  return address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "Not connected";
}

function formatDate(value) {
  if (!value) return "Pending";
  const date = typeof value === "number" ? new Date(value) : new Date(String(value));
  return Number.isNaN(date.getTime()) ? "Pending" : date.toLocaleString();
}

function formatEth(value) {
  const amount = Number(value || 0);
  return Number.isFinite(amount) ? amount.toFixed(4) : "0.0000";
}

function formatNumber(value, decimals = 0) {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount)) return "0";
  return decimals > 0 ? amount.toFixed(decimals) : String(Math.round(amount));
}

function getCurrentDateTimeLocal() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

function statusTone(status) {
  if (status === "retired") return "danger";
  if (status === "listed") return "accent";
  if (status === "sold") return "muted";
  return "success";
}

function sourceLabel(sourceType) {
  return SOURCE_LABELS[sourceType] || sourceType || "Unknown";
}

function matchesStatus(rec, statusFilter) {
  return statusFilter === "all" ? true : rec.currentStatus === statusFilter;
}

function matchesSource(rec, sourceFilter) {
  return sourceFilter === "all" ? true : rec.sourceType === sourceFilter;
}

function sortBySource(records, direction = "asc") {
  const factor = direction === "desc" ? -1 : 1;
  return [...records].sort((left, right) => {
    const sourceCompare = sourceLabel(left.sourceType).localeCompare(sourceLabel(right.sourceType));
    if (sourceCompare !== 0) return sourceCompare * factor;
    return (right.id - left.id);
  });
}

function applyRecControls(records, { statusFilter, sourceFilter, sourceSort }) {
  return sortBySource(
    (records || []).filter((rec) => matchesStatus(rec, statusFilter) && matchesSource(rec, sourceFilter)),
    sourceSort
  );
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

function MotionButton({ className = "", children, disabled, ...props }) {
  const reduceMotion = useReducedMotion();
  const { type, ...rest } = props;

  return (
    <motion.button
      className={className}
      type={type || "button"}
      disabled={disabled}
      whileHover={reduceMotion || disabled ? undefined : { scale: 1.02 }}
      whileTap={reduceMotion || disabled ? undefined : { scale: 0.98 }}
      transition={springSnappy}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

function Panel({ title, subtitle, action, children }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.section
      className="glass surface-transition rounded-2xl p-6"
      // Avoid moving the whole panel on hover; it can cause hitbox jitter on nested buttons.
      transition={springSoft}
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white">{title}</h2>
          {subtitle && <p className="mt-2 text-sm text-slate-400">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

function AnimatedValue({ value, className = "" }) {
  const animationKey = typeof value === "string" ? value : JSON.stringify(value);
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={animationKey}
        className={`value-update ${className}`}
        initial={reduceMotion ? false : { opacity: 0.45, y: 6, filter: "blur(4px)" }}
        animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
        exit={reduceMotion ? undefined : { opacity: 0.45, y: -4, filter: "blur(4px)" }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        {value}
      </motion.div>
    </AnimatePresence>
  );
}

function MetricCard({ label, value, detail }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className="glass interactive-card surface-transition rounded-xl p-5"
      // Keep hover purely visual to prevent pointer hitbox jitter.
      transition={springSoft}
      style={{ transformStyle: "preserve-3d" }}
    >
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <AnimatedValue value={value} className="mt-3 text-3xl font-extrabold text-white" />
      {detail && <p className="mt-2 text-sm text-slate-400">{detail}</p>}
    </motion.div>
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
          <MotionButton className="button-ghost" onClick={onRetry}>Retry Check</MotionButton>
        </div>
      </div>
    </div>
  );
}

function Shell({ address, isAdmin, onConnect, children }) {
  const reduceMotion = useReducedMotion();
  const nav = isAdmin
    ? [["Admin", "/admin", Shield]]
    : [
        ["Dashboard", "/dashboard", Gauge],
        ["Mint", "/mint", Leaf],
        ["Marketplace", "/marketplace", ShoppingCart]
      ];

  return (
    <div className="min-h-screen bg-[#07111f] text-slate-100">
      <div className="fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(34,211,238,0.22),transparent_20%),radial-gradient(circle_at_84%_16%,rgba(99,102,241,0.22),transparent_24%),radial-gradient(circle_at_80%_80%,rgba(217,70,239,0.16),transparent_20%),linear-gradient(180deg,#030712_0%,#07111f_45%,#08131f_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:48px_48px] opacity-40" />
        <motion.div
          className="pointer-events-none absolute -left-20 top-16 h-64 w-64 rounded-full bg-cyan-300/10 blur-3xl"
          animate={reduceMotion ? undefined : { x: [0, 36, -12, 0], y: [0, 24, -18, 0], scale: [1, 1.08, 0.96, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="pointer-events-none absolute right-0 top-1/3 h-72 w-72 rounded-full bg-indigo-300/10 blur-3xl"
          animate={reduceMotion ? undefined : { x: [0, -30, 10, 0], y: [0, -20, 14, 0], scale: [1, 0.94, 1.06, 1] }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/70 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-[linear-gradient(135deg,#22d3ee,#6366f1,#d946ef)] text-white shadow-neon"><Zap size={20} /></span>
            <div>
              <p className="text-lg font-extrabold text-white">AetherGrid</p>
              <p className="text-xs text-slate-400">Energy → Credit → Trade → Retirement</p>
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
          <MotionButton className="button-primary min-w-[174px]" onClick={onConnect}><Wallet size={16} />{address ? shortAddress(address) : "Connect Wallet"}</MotionButton>
        </div>
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 pb-4 md:hidden">
          {nav.map(([label, path, Icon]) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) => `flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold ${isActive ? "bg-white/10 text-white" : "border border-white/10 bg-white/5 text-slate-300"}`}
            >
              <Icon size={16} />{label}
            </NavLink>
          ))}
        </div>
      </header>
      {children}
    </div>
  );
}

function Landing({ connect, connecting, address, error, compatible, isAdmin }) {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  async function handleStart() {
    const next = await connect();
    if (!next) return;
    navigate(isAdminAddress(next) ? "/admin" : "/dashboard");
  }

  return (
    <motion.div
      className="page-enter mx-auto grid min-h-[calc(100vh-76px)] max-w-7xl items-center gap-8 px-4 py-12 lg:grid-cols-[1.1fr_0.9fr]"
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div>
        <Badge tone="accent">{shortChainLabel(getConfiguredChain().chainId)} REC exchange</Badge>
        <h1 className="mt-6 max-w-4xl text-5xl font-extrabold leading-tight tracking-tight text-white md:text-7xl">Trade renewable energy credits with lifecycle clarity.</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">AetherGrid keeps 1 REC = 1 MWh, supports partial marketplace buying, and now layers dashboard analytics, retirement tracking, and REC history on top of the existing mint-list-buy flow.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <MotionButton className="button-primary" onClick={handleStart} disabled={connecting || !compatible}>{connecting ? <LoaderCircle className="animate-spin" size={16} /> : <Wallet size={16} />}Connect and continue</MotionButton>
          {!isAdmin && <Link to="/marketplace" className="button-ghost">Browse market<ArrowRight size={16} /></Link>}
        </div>
        {address && <p className="mt-4 text-sm text-cyan-300">Connected wallet: {shortAddress(address)}</p>}
        {error && <p className="mt-3 text-sm text-rose-300">{error}</p>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <MetricCard label="Standard" value="1 REC = 1 MWh" detail="All minting, listing, buying, and retirement views now follow the same quantity model." />
        <MetricCard label="Marketplace" value="Partial buy" detail="Buy only the remaining MWh you need, with dynamic total pricing." />
        <MetricCard label="Retirement" value="Lifecycle-aware" detail="Credits can be manually retired and then stay excluded from marketplace reuse." />
        <MetricCard label="Transparency" value="Timeline view" detail="Each REC shows minter, timestamps, trade history, and current status." />
      </div>
    </motion.div>
  );
}

function Timeline({ items }) {
  if (!items?.length) {
    return <p className="text-sm text-slate-500">No history recorded yet.</p>;
  }

  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={`${item.type}-${item.timestamp || index}`} className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <Badge tone={item.type === "retired" ? "danger" : item.type === "listed" ? "accent" : "success"}>{item.title}</Badge>
            <span className="text-xs text-slate-500">{formatDate(item.timestamp)}</span>
          </div>
          <p className="mt-2 text-sm text-slate-300">{item.detail}</p>
        </div>
      ))}
    </div>
  );
}

function TimelineDropdown({ items, title = "Timeline" }) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  return (
    <div>
      <motion.button
        className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left"
        onClick={() => setOpen((value) => !value)}
        whileHover={reduceMotion ? undefined : { scale: 1.01, y: -1 }}
        whileTap={reduceMotion ? undefined : { scale: 0.985 }}
        transition={springSnappy}
      >
        <span className="text-sm font-semibold text-slate-200">{title}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={springSnappy}>
          <ChevronDown className="transition" size={16} />
        </motion.span>
      </motion.button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className="mt-3 overflow-hidden"
            initial={reduceMotion ? false : { height: 0, opacity: 0, y: -4 }}
            animate={{ height: "auto", opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { height: 0, opacity: 0, y: -4 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <Timeline items={items} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function RecControls({ statusFilter, onStatusChange, sourceFilter, onSourceChange, sourceSort, onSourceSortChange }) {
  return (
    <div className="mb-4 grid gap-3 md:grid-cols-3">
      <select className="input" value={statusFilter} onChange={(event) => onStatusChange(event.target.value)}>
        <option value="all">All statuses</option>
        <option value="active">Active</option>
        <option value="listed">Listed</option>
        <option value="retired">Retired</option>
        <option value="sold">Sold</option>
      </select>
      <select className="input" value={sourceFilter} onChange={(event) => onSourceChange(event.target.value)}>
        <option value="all">All energy types</option>
        {Object.entries(SOURCE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <select className="input" value={sourceSort} onChange={(event) => onSourceSortChange(event.target.value)}>
        <option value="asc">Energy type A-Z</option>
        <option value="desc">Energy type Z-A</option>
      </select>
    </div>
  );
}

function RetirementModal({ rec, open, busy, onClose, onConfirm }) {
  const [purpose, setPurpose] = useState("");
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) setPurpose("");
  }, [open]);

  if (!open || !rec) return null;

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur-sm"
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0 }}
      >
      <motion.div
        className="glass w-full max-w-lg rounded-2xl p-6"
        initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: 10, scale: 0.98 }}
        transition={springSoft}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-extrabold text-white">Retire REC #{rec.id}</h3>
            <p className="mt-2 text-sm text-slate-400">Retire this REC to offset {rec.availableQuantityMWh} MWh of energy consumption?</p>
          </div>
          <MotionButton className="button-ghost px-3 py-2" onClick={onClose}><X size={16} /></MotionButton>
        </div>
        <label className="text-sm font-semibold text-slate-300">Purpose (optional)</label>
        <input
          className="input mt-2"
          placeholder="home, factory, EV, datacenter"
          value={purpose}
          onChange={(event) => setPurpose(event.target.value)}
        />
        <div className="mt-5 flex justify-end gap-3">
          <MotionButton className="button-ghost" onClick={onClose} disabled={busy}>Cancel</MotionButton>
          <MotionButton className="button-primary" onClick={() => onConfirm(purpose)} disabled={busy}>
            {busy ? <LoaderCircle className="animate-spin" size={16} /> : "Confirm retirement"}
          </MotionButton>
        </div>
      </motion.div>
    </motion.div>
    </AnimatePresence>
  );
}

function RecCard({ rec, listDraft, onListDraftChange, onList, onRetire, busy, readOnly = false }) {
  const totalValue = Number(listDraft || 0) > 0 ? (Number(listDraft) * rec.availableQuantityMWh).toFixed(4) : "0.0000";
  const reduceMotion = useReducedMotion();

  return (
    <motion.article
      className="interactive-card surface-transition rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-glass"
      // Prevent hover movement from interfering with nested button clicks.
      transition={springSoft}
      style={{ transformStyle: "preserve-3d" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-extrabold text-white">REC #{rec.id}</p>
          <p className="mt-1 text-sm text-slate-400">Minted by {shortAddress(rec.mintedBy)}</p>
        </div>
        <Badge tone={statusTone(rec.currentStatus)}>{rec.currentStatus[0].toUpperCase() + rec.currentStatus.slice(1)}</Badge>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge tone="muted">{SOURCE_LABELS[rec.sourceType] || rec.sourceType}</Badge>
        <span className="text-sm text-slate-400">{rec.plantName || "Unnamed plant"}</span>
      </div>

      <p className="mt-4 text-3xl font-extrabold text-cyan-300">{rec.availableQuantityMWh} / {rec.totalQuantityMWh} MWh</p>
      <div className="mt-3 space-y-2 text-sm text-slate-400">
        <p className="flex items-center gap-2"><MapPin size={14} />{rec.location}</p>
        <p>Generated: {formatDate(rec.generationTimestamp)}</p>
        {rec.meterId && <p>Meter ID: {rec.meterId}</p>}
        {rec.parentRecId > 0 && <p>Purchased from REC #{rec.parentRecId}</p>}
      </div>

      {rec.currentStatus === "listed" && (
        <div className="mt-4 rounded-xl border border-cyan-400/20 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-200">
          Listed at {rec.pricePerUnitEth} ETH per MWh
        </div>
      )}

      {rec.currentStatus === "retired" && rec.retirement && (
        <div className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          Retired on {formatDate(rec.retirement.retiredAt)}{rec.retirement.purpose ? ` for ${rec.retirement.purpose}` : ""}.{" "}
          <span className="text-rose-100/90">
            {formatNumber(rec.retirement.energyRetiredMWh ?? rec.retirement.quantityMWh)} MWh | ~{formatNumber(rec.retirement.carbonOffsetKg)} kg CO₂
          </span>
        </div>
      )}

      {rec.currentStatus === "active" && !readOnly && (
        <div className="mt-5 space-y-3">
          <input
            className="input"
            type="number"
            min="0.000001"
            step="0.000001"
            placeholder="ETH per MWh"
            value={listDraft}
            onChange={(event) => onListDraftChange(event.target.value)}
          />
          <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-300">
            Full lot value at this price: {totalValue} ETH
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <MotionButton className="button-primary w-full" onClick={onList} disabled={busy || rec.availableQuantityMWh <= 0}>List REC</MotionButton>
            <MotionButton className="button-ghost w-full" onClick={onRetire} disabled={busy || rec.availableQuantityMWh <= 0}>Retire</MotionButton>
          </div>
        </div>
      )}

      <div className="mt-6">
        <TimelineDropdown items={rec.timeline} />
      </div>
    </motion.article>
  );
}

function DashboardPage({ address, sessionKey }) {
  const { stats, credits, groupedCredits, loading, error, refresh } = useUserPortfolio(address, sessionKey);
  const reduceMotion = useReducedMotion();
  const [priceDrafts, setPriceDrafts] = useState({});
  const [action, setAction] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [retireTarget, setRetireTarget] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sourceSort, setSourceSort] = useState("asc");

  const activeCredits = groupedCredits.active.length || groupedCredits.listed.length
    ? [...groupedCredits.active, ...groupedCredits.listed]
    : credits.filter((rec) => rec.currentStatus !== "retired");
  const retiredCredits = groupedCredits.retired.length
    ? groupedCredits.retired
    : credits.filter((rec) => rec.currentStatus === "retired");
  const visibleOwnedCredits = applyRecControls(activeCredits, { statusFilter, sourceFilter, sourceSort });
  const visibleRetiredCredits = applyRecControls(retiredCredits, { statusFilter, sourceFilter, sourceSort });

  async function handleList(rec) {
    const price = priceDrafts[rec.id];
    if (!price || Number(price) <= 0) {
      setAction("Enter a valid ETH price per MWh before listing.");
      return;
    }

    setBusyId(rec.id);
    setAction(`Listing REC #${rec.id}...`);
    try {
      await listREC(rec.id, price);
      await refresh();
      setAction(`REC #${rec.id} is now listed.`);
    } catch (err) {
      setAction(err?.message || String(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRetire(purpose) {
    if (!retireTarget) return;
    setBusyId(retireTarget.id);
    setAction(`Retiring REC #${retireTarget.id}...`);
    try {
      const result = await retireREC(retireTarget.id, { walletAddress: address, purpose });
      await refresh();
      const energy = result?.energy ?? result?.retirement?.energyRetiredMWh ?? result?.retirement?.quantityMWh;
      const carbon = result?.carbon_offset ?? result?.retirement?.carbonOffsetKg;
      if (energy !== undefined && carbon !== undefined) {
        setAction(`Offset: ${formatNumber(energy)} MWh | ~${formatNumber(carbon)} kg CO₂`);
      } else {
        setAction(`REC #${retireTarget.id} retired successfully.`);
      }
      setRetireTarget(null);
    } catch (err) {
      setAction(err?.message || String(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <motion.div
      className="page-enter mx-auto max-w-7xl px-4 py-10"
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-4xl font-extrabold text-white">Dashboard</h1>
          <p className="mt-3 max-w-2xl text-slate-400">Track the REC lifecycle for wallet {shortAddress(address)} without adding vanity metrics. Quantities are always shown in MWh.</p>
        </div>
        <Badge>{shortChainLabel(getConfiguredChain().chainId)}</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <MetricCard label="Total RECs minted" value={String(stats.totalRecsMinted)} detail="Primary credits minted by this wallet." />
        <MetricCard label="Total energy generated" value={`${stats.totalEnergyGeneratedMWh} MWh`} detail="All minted energy recorded for this wallet." />
        <MetricCard label="Active listings" value={String(stats.activeListings)} detail="Credits currently available in the marketplace." />
        <MetricCard label="Sold credits" value={`${stats.soldCreditsMWh} MWh`} detail="Quantity sold through partial or full marketplace trades." />
        <MetricCard
          label="Retired impact"
          value={`${stats.retiredCreditsMWh} MWh | ~${formatNumber(stats.totalCarbonOffsetKg ?? stats.total_carbon_offset)} kg CO₂`}
          detail="Energy permanently offset and removed from marketplace reuse."
        />
        <MetricCard
          label="Revenue"
          value={<div><div>Earned {formatEth(stats.revenueEarnedEth)} ETH</div><div className="mt-2 text-xl text-slate-300">Spent {formatEth(stats.revenueSpentEth)} ETH</div></div>}
          detail="Marketplace cash flow for this wallet."
        />
      </div>

      <div className="mt-6 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-5 py-4 text-sm text-emerald-100">
        Energy → Credit → Trade → Retirement
      </div>

      <div className="mt-6">
        <Panel title="Owned credits" subtitle="Active and listed credits stay here until they are retired." action={<MotionButton className="button-ghost" onClick={refresh}>{loading ? <LoaderCircle className="animate-spin" size={16} /> : "Refresh"}</MotionButton>}>
          <RecControls
            statusFilter={statusFilter}
            onStatusChange={setStatusFilter}
            sourceFilter={sourceFilter}
            onSourceChange={setSourceFilter}
            sourceSort={sourceSort}
            onSourceSortChange={setSourceSort}
          />
          <ErrorBanner message={error || action} />
          {!visibleOwnedCredits.length && !loading && <p className="mt-4 text-slate-400">No owned credits match the current filters.</p>}
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            {visibleOwnedCredits.map((rec) => (
              <RecCard
                key={rec.id}
                rec={rec}
                listDraft={priceDrafts[rec.id] || ""}
                onListDraftChange={(value) => setPriceDrafts((prev) => ({ ...prev, [rec.id]: value }))}
                onList={() => handleList(rec)}
                onRetire={() => setRetireTarget(rec)}
                busy={busyId === rec.id}
              />
            ))}
          </div>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Retired credits" subtitle="Retired RECs are separated from active inventory and cannot be relisted through the app.">
          {!visibleRetiredCredits.length && <p className="text-slate-400">No retired credits match the current filters.</p>}
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            {visibleRetiredCredits.map((rec) => (
              <RecCard
                key={rec.id}
                rec={rec}
                listDraft=""
                onListDraftChange={() => {}}
                onList={() => {}}
                onRetire={() => {}}
                busy={false}
              />
            ))}
          </div>
        </Panel>
      </div>

      <RetirementModal
        rec={retireTarget}
        open={Boolean(retireTarget)}
        busy={busyId === retireTarget?.id}
        onClose={() => setRetireTarget(null)}
        onConfirm={handleRetire}
      />
    </motion.div>
  );
}

function MintPage({ address, sessionKey }) {
  const { refresh } = useUserPortfolio(address, sessionKey);
  const reduceMotion = useReducedMotion();
  const [form, setForm] = useState({
    energyAmountMWh: "",
    generationTimestamp: getCurrentDateTimeLocal(),
    location: LOCATION_OPTIONS[0],
    sourceType: "solar",
    meterId: "",
    plantName: PLANT_OPTIONS[0]
  });
  const [errors, setErrors] = useState({});
  const [action, setAction] = useState("");
  const [busy, setBusy] = useState(false);

  function validate() {
    const nextErrors = {};
    if (!form.energyAmountMWh || !Number.isInteger(Number(form.energyAmountMWh)) || Number(form.energyAmountMWh) <= 0) {
      nextErrors.energyAmountMWh = "Enter a whole-number energy amount in MWh.";
    }
    if (!form.generationTimestamp) nextErrors.generationTimestamp = "Choose the generation timestamp.";
    if (!form.location.trim()) nextErrors.location = "Location is required.";
    if (!form.sourceType.trim()) nextErrors.sourceType = "Source type is required.";
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function submit() {
    if (!validate()) {
      setAction("Complete the required minting fields.");
      return;
    }

    setBusy(true);
    setAction("Validating mint details...");
    try {
      const payload = { walletAddress: address, ...form };
      const validation = await validateMintDraft(payload);
      if (validation.duplicate) {
        setAction("This REC metadata already exists for your wallet. Duplicate minting is blocked in the app.");
        return;
      }

      setAction("Submitting mint transaction...");
      const minted = await mintREC(form);
      if (!minted.recId) {
        throw new Error("Mint succeeded, but the new REC id could not be read from the transaction receipt.");
      }

      const metadataResult = await saveMintedRecMetadata(minted.recId, {
        walletAddress: address,
        ...form,
        txHash: minted.txHash,
        metadataFingerprint: validation.fingerprint
      });
      await refresh();
      setForm({
        energyAmountMWh: "",
        generationTimestamp: getCurrentDateTimeLocal(),
        location: LOCATION_OPTIONS[0],
        sourceType: "solar",
        meterId: "",
        plantName: PLANT_OPTIONS[0]
      });
      setErrors({});
      setAction(metadataResult.stored
        ? `REC #${minted.recId} minted and metadata recorded.`
        : `REC #${minted.recId} minted. Backend metadata sync is currently unavailable, but the on-chain mint succeeded.`);
    } catch (err) {
      setAction(err?.message || String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      className="page-enter mx-auto max-w-4xl px-4 py-10"
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="mb-8">
        <h1 className="text-4xl font-extrabold text-white">Mint</h1>
        <p className="mt-3 max-w-2xl text-slate-400">Create a REC with clean structured metadata and fast demo-friendly defaults. All quantities remain in MWh.</p>
      </div>

      <Panel title="Producer mint form" subtitle="Energy amount, timestamp, location, source type, meter ID, and plant name.">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="text-sm font-semibold text-slate-300">Energy amount (MWh)</label>
            <input className="input mt-2" type="number" min="1" step="1" value={form.energyAmountMWh} onChange={(event) => setForm((prev) => ({ ...prev, energyAmountMWh: event.target.value }))} />
            {errors.energyAmountMWh && <p className="mt-2 text-sm text-rose-300">{errors.energyAmountMWh}</p>}
          </div>
          <div>
            <label className="text-sm font-semibold text-slate-300">Timestamp</label>
            <input className="input mt-2" type="datetime-local" value={form.generationTimestamp} onChange={(event) => setForm((prev) => ({ ...prev, generationTimestamp: event.target.value }))} />
            {errors.generationTimestamp && <p className="mt-2 text-sm text-rose-300">{errors.generationTimestamp}</p>}
          </div>
          <div>
            <label className="text-sm font-semibold text-slate-300">Location</label>
            <select className="input mt-2" value={form.location} onChange={(event) => setForm((prev) => ({ ...prev, location: event.target.value }))}>
              {LOCATION_OPTIONS.map((location) => <option key={location} value={location}>{location}</option>)}
            </select>
            {errors.location && <p className="mt-2 text-sm text-rose-300">{errors.location}</p>}
          </div>
          <div>
            <label className="text-sm font-semibold text-slate-300">Source type</label>
            <select className="input mt-2" value={form.sourceType} onChange={(event) => setForm((prev) => ({ ...prev, sourceType: event.target.value }))}>
              {Object.entries(SOURCE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            {errors.sourceType && <p className="mt-2 text-sm text-rose-300">{errors.sourceType}</p>}
          </div>
          <div>
            <label className="text-sm font-semibold text-slate-300">Meter ID</label>
            <input className="input mt-2" value={form.meterId} onChange={(event) => setForm((prev) => ({ ...prev, meterId: event.target.value }))} placeholder="MTR-204-A" />
          </div>
          <div>
            <label className="text-sm font-semibold text-slate-300">Plant name</label>
            <select className="input mt-2" value={form.plantName} onChange={(event) => setForm((prev) => ({ ...prev, plantName: event.target.value }))}>
              {PLANT_OPTIONS.map((plantName) => <option key={plantName} value={plantName}>{plantName}</option>)}
            </select>
          </div>
        </div>

        <MotionButton className="button-primary mt-5 w-full" onClick={submit} disabled={busy}>
          {busy ? <LoaderCircle className="animate-spin" size={16} /> : "Mint REC"}
        </MotionButton>
        {action && <p className="mt-4 text-sm text-slate-300">{action}</p>}
      </Panel>
    </motion.div>
  );
}

function MarketplacePage({ address, sessionKey }) {
  const { recs, loading, error, refresh } = useMarketplaceRECs(sessionKey);
  const reduceMotion = useReducedMotion();
  const [amounts, setAmounts] = useState({});
  const [action, setAction] = useState("");
  const [busyId, setBusyId] = useState(null);

  async function handleBuy(rec) {
    const quantity = Number(amounts[rec.id] || rec.availableQuantityMWh);
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > rec.availableQuantityMWh) {
      setAction(`Choose a quantity between 1 and ${rec.availableQuantityMWh} MWh.`);
      return;
    }

    setBusyId(rec.id);
    setAction(`Submitting purchase for REC #${rec.id}...`);
    try {
      await buyREC(rec.id, quantity, rec.pricePerUnitWei);
      await refresh();
      setAction(`Bought ${quantity} MWh from REC #${rec.id}.`);
      setAmounts((prev) => ({ ...prev, [rec.id]: "" }));
    } catch (err) {
      setAction(err?.message || String(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <motion.div
      className="page-enter mx-auto max-w-7xl px-4 py-10"
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-4xl font-extrabold text-white">Marketplace</h1>
          <p className="mt-3 max-w-2xl text-slate-400">Each listing exposes total quantity, remaining quantity, and price per MWh. The total price updates as you change the purchase quantity.</p>
        </div>
        <Badge tone="accent">Open market</Badge>
      </div>

      <Panel title="Active listings" subtitle="Retired credits stay out of this feed. Partial purchases reduce remaining MWh until a listing reaches zero." action={<MotionButton className="button-ghost" onClick={refresh}>{loading ? <LoaderCircle className="animate-spin" size={16} /> : "Refresh"}</MotionButton>}>
        <ErrorBanner message={error || action} />
        {!recs.length && !loading && <p className="text-slate-400">No active listings found.</p>}
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {recs.map((rec) => {
            const quantity = Number(amounts[rec.id] || rec.availableQuantityMWh);
            const totalEstimate = quantity > 0 ? (Number(rec.pricePerUnitEth || 0) * quantity).toFixed(4) : "0.0000";
            return (
              <motion.article
                key={rec.id}
                className="interactive-card surface-transition rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-glass"
                // Prevent hover movement from interfering with nested input/button clicks.
                transition={springSoft}
                style={{ transformStyle: "preserve-3d" }}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-extrabold text-white">REC #{rec.id}</p>
                  <Badge tone="accent">{shortAddress(rec.owner)}</Badge>
                </div>
                <div className="mt-4 flex items-center gap-2 text-sm text-slate-300">
                  {rec.sourceType === "solar" ? <SunMedium size={16} /> : <Wind size={16} />}
                  <span>{SOURCE_LABELS[rec.sourceType] || rec.sourceType}</span>
                </div>
                <div className="mt-4 space-y-2 text-sm text-slate-300">
                  <p>Total quantity: <span className="font-semibold text-white">{rec.totalQuantityMWh} MWh</span></p>
                  <p>Remaining quantity: <span className="font-semibold text-cyan-300">{rec.availableQuantityMWh} MWh</span></p>
                  <p>Price per unit: <span className="font-semibold text-white">{rec.pricePerUnitEth} ETH</span></p>
                  <p>{rec.plantName} · {rec.location}</p>
                </div>

                <div className="mt-4 space-y-3">
                  <input
                    className="input"
                    type="number"
                    min="1"
                    step="1"
                    max={rec.availableQuantityMWh}
                    value={amounts[rec.id] || rec.availableQuantityMWh}
                    onChange={(event) => setAmounts((prev) => ({ ...prev, [rec.id]: event.target.value }))}
                  />
                  <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-300">
                    Dynamic total price: {totalEstimate} ETH
                  </div>
                  <MotionButton
                    className="button-primary w-full"
                    disabled={!address || address.toLowerCase() === rec.owner.toLowerCase() || busyId === rec.id}
                    onClick={() => handleBuy(rec)}
                  >
                    {busyId === rec.id ? <LoaderCircle className="animate-spin" size={16} /> : <ShoppingCart size={16} />}
                    Buy quantity
                  </MotionButton>
                </div>

                <div className="mt-6">
                  <TimelineDropdown items={rec.timeline} />
                </div>
              </motion.article>
            );
          })}
        </div>
      </Panel>
    </motion.div>
  );
}

function AdminPage({ sessionKey }) {
  const { stats, recs, loading, error, refresh } = useAdminAnalytics(true, sessionKey);
  const reduceMotion = useReducedMotion();
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sourceSort, setSourceSort] = useState("asc");
  const [openWallets, setOpenWallets] = useState({});

  const filteredRecs = applyRecControls(recs, { statusFilter, sourceFilter, sourceSort });
  const groupedWallets = filteredRecs.reduce((accumulator, rec) => {
    const key = rec.owner;
    if (!accumulator[key]) accumulator[key] = [];
    accumulator[key].push(rec);
    return accumulator;
  }, {});
  const walletEntries = Object.entries(groupedWallets)
    .map(([wallet, walletRecs]) => ({
      wallet,
      recs: walletRecs,
      totalQuantityMWh: walletRecs.reduce((sum, rec) => sum + rec.availableQuantityMWh, 0),
      retiredCount: walletRecs.filter((rec) => rec.currentStatus === "retired").length,
      listedCount: walletRecs.filter((rec) => rec.currentStatus === "listed").length,
      activeCount: walletRecs.filter((rec) => rec.currentStatus === "active").length
    }))
    .sort((left, right) => right.totalQuantityMWh - left.totalQuantityMWh || right.recs.length - left.recs.length);

  return (
    <motion.div
      className="page-enter mx-auto max-w-7xl px-4 py-10"
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="mb-8 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold text-white">Admin Dashboard</h1>
          <p className="mt-3 max-w-2xl text-slate-400">Global registry analytics powered by chain state plus backend lifecycle metadata.</p>
        </div>
        <Badge tone="accent">Admin</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <MetricCard label="Total RECs minted" value={String(stats.totalRecsMinted || 0)} detail="All REC lots minted on-chain." />
        <MetricCard label="Total energy generated" value={`${stats.totalEnergyGeneratedMWh || 0} MWh`} detail="Cumulative minted energy." />
        <MetricCard label="Active listings" value={String(stats.activeListings || 0)} detail="Listings currently open." />
        <MetricCard label="Sold credits" value={`${stats.soldCreditsMWh || 0} MWh`} detail="Marketplace energy already sold." />
        <MetricCard label="Retired credits" value={`${stats.retiredCreditsMWh || 0} MWh`} detail="Energy permanently offset." />
        <MetricCard label="Revenue" value={`${formatEth(stats.revenueEth)} ETH`} detail="Gross marketplace turnover." />
      </div>

      <div className="mt-6">
        <Panel title="Wallet registry" subtitle="Grouped by wallet so the admin can scan producers/owners first, then expand only the relevant REC sets." action={<MotionButton className="button-ghost" onClick={refresh}>{loading ? <LoaderCircle className="animate-spin" size={16} /> : "Refresh"}</MotionButton>}>
          <RecControls
            statusFilter={statusFilter}
            onStatusChange={setStatusFilter}
            sourceFilter={sourceFilter}
            onSourceChange={setSourceFilter}
            sourceSort={sourceSort}
            onSourceSortChange={setSourceSort}
          />
          <ErrorBanner message={error} />
          {!walletEntries.length && !loading && <p className="text-slate-400">No wallets match the current filters.</p>}
          <div className="mt-4 space-y-4">
            {walletEntries.map((entry) => {
              const isOpen = Boolean(openWallets[entry.wallet]);
              return (
                <div key={entry.wallet} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <motion.button
                    className="flex w-full items-start justify-between gap-4 text-left"
                    onClick={() => setOpenWallets((prev) => ({ ...prev, [entry.wallet]: !prev[entry.wallet] }))}
                    whileHover={reduceMotion ? undefined : { scale: 1.005, y: -1 }}
                    whileTap={reduceMotion ? undefined : { scale: 0.995 }}
                    transition={springSnappy}
                  >
                    <div>
                      <p className="font-extrabold text-white">{shortAddress(entry.wallet)}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge>{entry.recs.length} RECs</Badge>
                        <Badge tone="success">{entry.activeCount} active</Badge>
                        <Badge tone="accent">{entry.listedCount} listed</Badge>
                        <Badge tone="danger">{entry.retiredCount} retired</Badge>
                        <Badge tone="muted">{entry.totalQuantityMWh} MWh visible</Badge>
                      </div>
                    </div>
                    <motion.span animate={{ rotate: isOpen ? 180 : 0 }} transition={springSnappy}>
                      <ChevronDown className="transition" size={18} />
                    </motion.span>
                  </motion.button>
                  {isOpen && (
                    <div className="mt-4 space-y-3">
                      {entry.recs.map((rec) => (
                        <div key={rec.id} className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                              <p className="font-semibold text-white">REC #{rec.id}</p>
                              <p className="mt-1 text-sm text-slate-400">
                                {sourceLabel(rec.sourceType)} · {rec.plantName} · {rec.location}
                              </p>
                              <p className="mt-1 text-sm text-slate-400">
                                {rec.availableQuantityMWh} / {rec.totalQuantityMWh} MWh · Minted by {shortAddress(rec.mintedBy)}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Badge tone={statusTone(rec.currentStatus)}>{rec.currentStatus}</Badge>
                              <Badge tone="muted">{rec.pricePerUnitEth} ETH/MWh</Badge>
                            </div>
                          </div>
                          <div className="mt-3">
                            <RecCard
                              rec={rec}
                              listDraft=""
                              onListDraftChange={() => {}}
                              onList={() => {}}
                              onRetire={() => {}}
                              busy={false}
                              readOnly
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </motion.div>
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
    if (!wallet.isAdmin && (location.pathname === "/" || location.pathname === "/admin")) {
      navigate("/dashboard", { replace: true });
    }
  }, [compatibility.ok, connected, location.pathname, navigate, wallet.isAdmin]);

  async function handleConnect() {
    return wallet.connect();
  }

  return (
    <Shell address={wallet.address} isAdmin={wallet.isAdmin} onConnect={handleConnect}>
      {!compatibility.checking && !compatibility.ok && <ContractWarning error={compatibility.error} onRetry={compatibility.refresh} />}
      <Routes>
        <Route path="/" element={<Landing connect={handleConnect} connecting={wallet.connecting || compatibility.checking} address={wallet.address} error={wallet.error} compatible={compatibility.ok} isAdmin={wallet.isAdmin} />} />
        <Route path="/dashboard" element={connected && compatibility.ok && !wallet.isAdmin ? <DashboardPage address={wallet.address} sessionKey={wallet.sessionKey} /> : <Navigate to={connected && wallet.isAdmin ? "/admin" : "/"} replace />} />
        <Route path="/mint" element={connected && compatibility.ok && !wallet.isAdmin ? <MintPage address={wallet.address} sessionKey={wallet.sessionKey} /> : <Navigate to={connected && wallet.isAdmin ? "/admin" : "/"} replace />} />
        <Route path="/marketplace" element={compatibility.ok && !wallet.isAdmin ? <MarketplacePage address={wallet.address} sessionKey={wallet.sessionKey} /> : <Navigate to={connected && wallet.isAdmin ? "/admin" : "/"} replace />} />
        <Route path="/admin" element={connected && compatibility.ok && wallet.isAdmin ? <AdminPage sessionKey={wallet.sessionKey} /> : <Navigate to={connected ? "/dashboard" : "/"} replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}
