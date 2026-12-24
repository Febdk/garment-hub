// ── API Client dengan JWT Authorization Header ─────────────────────
// Same-origin: Express lokal atau Netlify rewrite /api/* ke Railway API.
const API_BASE_URL = "";

function getAuthHeaders() {
  const token = localStorage.getItem("gcwh_token");
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

// Wrapper fetch yang otomatis handle 401/403 (token expired/invalid)
async function authFetch(url, options = {}) {
  const requestOptions = {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers || {}),
    },
  };
  const res = await fetch(`${API_BASE_URL}${url}`, requestOptions);

  // Hanya 401 (token hilang/expired) yang mengakhiri sesi.
  // 403 tetap dikembalikan ke pemanggil karena bisa berarti role tidak diizinkan.
  if (res.status === 401 && !url.includes("/api/login")) {
    const data = await res.clone().json().catch(() => ({}));
    localStorage.removeItem("gcwh_token");
    localStorage.removeItem("gcwh_user");
    window.dispatchEvent(
      new CustomEvent("gcwh-session-expired", { detail: data.error }),
    );
  }

  return res;
}

export const getBuyers = () => fetch(`${API_BASE_URL}/api/buyers`);

export const getPOs = () => authFetch("/api/data");

export const getStats = () => authFetch("/api/stats");

export const createPO = (payload) =>
  authFetch("/api/po", {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const bulkCreatePO = (rows) =>
  authFetch("/api/po/bulk", {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ rows }),
  });

export const updatePO = (id, payload) =>
  authFetch(`/api/po/${id}`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const updatePOStatus = (id, payload) =>
  authFetch(`/api/po/${id}/status`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const updateColorPlacement = (payload) =>
  authFetch("/api/color-placement", {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const updateBuyerLogo = (payload) =>
  authFetch("/api/buyers/logo", {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const removePO = (id) =>
  authFetch(`/api/po/${id}`, { method: "DELETE", headers: getAuthHeaders() });

export const loginUser = (payload) =>
  fetch(`${API_BASE_URL}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

export const getUsers = () =>
  authFetch("/api/users", { headers: getAuthHeaders() });

export const createUser = (payload) =>
  authFetch("/api/users", {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const updateUser = (id, payload) =>
  authFetch(`/api/users/${id}`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const removeUser = (id) =>
  authFetch(`/api/users/${id}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });

export const verifyToken = () =>
  authFetch("/api/verify-token", { headers: getAuthHeaders() });

export const getLogs = () =>
  authFetch("/api/logs", { headers: getAuthHeaders() });

// =========================================================================
// API TRACKING KARTON (GARMENT HUB V6)
// =========================================================================

export const recordCartonIn = (payload) =>
  authFetch("/api/cartons/in", {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const recordCartonOut = (payload) =>
  authFetch("/api/cartons/out", {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const getPoMovements = (id) =>
  authFetch(`/api/po/${id}/movements`, {
    headers: getAuthHeaders(),
  });

export const correctCartonMovement = (id, payload) =>
  authFetch(`/api/cartons/${id}`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const voidCartonMovement = (id, payload = {}) =>
  authFetch(`/api/cartons/${id}/void`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const transferCartons = (payload) =>
  authFetch("/api/cartons/transfer", {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const getCartonLedger = (params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  ).toString();
  return authFetch(`/api/cartons/ledger${qs ? `?${qs}` : ""}`, {
    headers: getAuthHeaders(),
  });
};

// =========================================================================
// API VERIFIKASI QTY TARGET (Helper -> Admin -> Helper)
// =========================================================================

export const getQtyVerifications = () =>
  authFetch("/api/qty-verifications", {
    headers: getAuthHeaders(),
  });

export const requestQtyVerification = (payload) =>
  authFetch("/api/qty-verifications", {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const resolveQtyVerification = (id, payload = {}) =>
  authFetch(`/api/qty-verifications/${id}/resolve`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

export const acknowledgeQtyVerification = (id) =>
  authFetch(`/api/qty-verifications/${id}/acknowledge`, {
    method: "PUT",
    headers: getAuthHeaders(),
  });

// =========================================================================
// API AKSI MASSAL PO (Admin Only)
// =========================================================================

export const bulkUpdatePoStatus = (ids, status) =>
  authFetch("/api/po/bulk-status", {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ ids, status }),
  });

export const bulkDeletePOs = (ids) =>
  authFetch("/api/po/bulk-delete", {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ ids }),
  });
