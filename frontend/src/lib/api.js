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
  plantRegistry: () => request("/plant-registry"),
  verifyEnergy: (payload) => request("/verify-energy", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  mintRec: (payload) => request("/mint-rec", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  recs: () => request("/recs"),
  listings: () => request("/listings")
};
