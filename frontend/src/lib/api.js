import { API_URL, CONTRACT_ADDRESS, getSignerContract } from "./contract";

const baseUrl = API_URL.replace(/\/+$/, "");
const apiBase = baseUrl.endsWith("/api") ? baseUrl : `${baseUrl}/api`;

async function request(path, options = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || data.errors?.join(", ") || `Request failed: ${response.status}`);
  }
  return data;
}

async function writeRec(tokenId, action, payload) {
  const contract = await getSignerContract();
  const message = JSON.stringify({
    operation: `AetherGrid REC ${action}`,
    contractAddress: CONTRACT_ADDRESS.toLowerCase(),
    tokenId: String(tokenId),
    issuedAt: Date.now(),
    payload
  });
  const signature = await contract.runner.signMessage(message);
  return request(`/recs/${tokenId}/${action}`, {
    method: "POST",
    body: JSON.stringify({ message, signature })
  });
}

export const api = {
  health: () => request("/health"),
  config: () => request("/config"),
  analytics: () => request("/analytics"),
  recs: (params = {}) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        search.set(key, String(value));
      }
    });
    const query = search.toString();
    return request(`/recs${query ? `?${query}` : ""}`);
  },
  listings: () => request("/listings"),
  portfolio: (wallet) => request(`/wallets/${wallet}/portfolio`),
  validateMint: (payload) => request("/recs/validate-mint", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  saveRecMetadata: async (tokenId, payload) => {
    const { supabaseConfigured } = await api.config();
    if (!supabaseConfigured) return { tokenId, stored: false };
    return writeRec(tokenId, "metadata", payload);
  },
  retireRec: async (tokenId, payload) => {
    const { supabaseConfigured } = await api.config();
    if (!supabaseConfigured) throw new Error("Retirement requires a configured Supabase registry.");
    return writeRec(tokenId, "retire", payload);
  }
};
