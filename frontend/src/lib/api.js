import { API_URL } from "./contract";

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
  saveRecMetadata: (tokenId, payload) => request(`/recs/${tokenId}/metadata`, {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  retireRec: (tokenId, payload) => request(`/recs/${tokenId}/retire`, {
    method: "POST",
    body: JSON.stringify(payload)
  })
};
