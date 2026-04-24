import { useCallback, useEffect, useMemo, useState } from "react";
import { connectWallet, ensureTargetChain, getConfiguredChain, isAdminAddress } from "../lib/contract";

export function useWallet() {
  const [address, setAddress] = useState("");
  const [chainId, setChainId] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const [sessionKey, setSessionKey] = useState(0);

  const hasProvider = typeof window !== "undefined" && Boolean(window.ethereum);

  const refreshChain = useCallback(async () => {
    if (!hasProvider) return;
    try {
      const hex = await window.ethereum.request({ method: "eth_chainId" });
      setChainId(Number.parseInt(hex, 16));
    } catch {}
  }, [hasProvider]);

  const connect = useCallback(async () => {
    if (!hasProvider || connecting) return "";
    setConnecting(true);
    setError("");
    try {
      await ensureTargetChain();
      const next = await connectWallet();
      setAddress(next || "");
      setSessionKey((value) => value + 1);
      await refreshChain();
      return next || "";
    } catch (err) {
      setError(err?.message || String(err));
      return "";
    } finally {
      setConnecting(false);
    }
  }, [connecting, hasProvider, refreshChain]);

  useEffect(() => {
    if (!hasProvider) return undefined;
    const onAccountsChanged = (accounts) => {
      setAddress(accounts?.[0] || "");
      setSessionKey((value) => value + 1);
      setError("");
    };
    const onChainChanged = () => {
      setSessionKey((value) => value + 1);
      refreshChain();
    };

    window.ethereum.on("accountsChanged", onAccountsChanged);
    window.ethereum.on("chainChanged", onChainChanged);
    refreshChain();
    return () => {
      window.ethereum.removeListener("accountsChanged", onAccountsChanged);
      window.ethereum.removeListener("chainChanged", onChainChanged);
    };
  }, [hasProvider, refreshChain]);

  const networkLabel = useMemo(() => getConfiguredChain().chainName, []);
  const isAdmin = useMemo(() => isAdminAddress(address), [address]);

  return {
    address,
    chainId,
    connecting,
    error,
    hasProvider,
    networkLabel,
    isAdmin,
    sessionKey,
    connect
  };
}
