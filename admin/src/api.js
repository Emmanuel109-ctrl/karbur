// Client HTTP de l'administration. Le jeton d'acces est renouvele automatiquement
// une fois en cas de reponse 401, puis la requete est rejouee.

const BASE = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '');
const ACCESS_KEY = 'sc_admin_access';
const REFRESH_KEY = 'sc_admin_refresh';

let accessToken = localStorage.getItem(ACCESS_KEY);
let refreshToken = localStorage.getItem(REFRESH_KEY);
let refreshPromise = null;
let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

function storeTokens(tokens) {
  accessToken = tokens?.accessToken ?? null;
  refreshToken = tokens?.refreshToken ?? null;
  if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
  else localStorage.removeItem(ACCESS_KEY);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  else localStorage.removeItem(REFRESH_KEY);
}

export function clearTokens() {
  storeTokens(null);
}

export function hasSession() {
  return Boolean(accessToken && refreshToken);
}

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message || 'Une erreur est survenue.');
    this.status = status;
    this.code = code || 'ERROR';
    this.details = details;
  }

  get displayMessage() {
    const detail = Array.isArray(this.details) && this.details.length ? ` (${this.details.join(', ')})` : '';
    return `${this.message}${detail}`;
  }
}

function buildQuery(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

async function rawRequest(method, path, { body, auth = true, headers = {} } = {}) {
  const finalHeaders = { ...headers };
  if (body !== undefined) finalHeaders['Content-Type'] = 'application/json';
  if (auth && accessToken) finalHeaders.Authorization = `Bearer ${accessToken}`;

  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: finalHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Serveur injoignable. Vérifiez que l’API est démarrée.');
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, data?.code, data?.message || `Erreur ${response.status}.`, data?.details);
  }
  return data;
}

async function tryRefresh() {
  if (!refreshToken) return false;
  if (!refreshPromise) {
    refreshPromise = rawRequest('POST', '/auth/refresh', { body: { refreshToken }, auth: false })
      .then((tokens) => {
        storeTokens(tokens);
        return true;
      })
      .catch(() => {
        clearTokens();
        return false;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

async function request(method, path, { body, auth = true, headers = {} } = {}) {
  try {
    return await rawRequest(method, path, { body, auth, headers });
  } catch (error) {
    if (auth && error instanceof ApiError && error.status === 401 && refreshToken) {
      const refreshed = await tryRefresh();
      if (refreshed) {
        return rawRequest(method, path, { body, auth, headers });
      }
      unauthorizedHandler?.();
    }
    throw error;
  }
}

const get = (path, params) => request('GET', `${path}${buildQuery(params)}`);

// Parcourt toutes les pages d'une liste (limite 100 par page) pour les exports CSV.
export async function fetchAllPages(fetcher, params = {}, maxPages = 40) {
  const first = await fetcher({ ...params, page: 1, limit: 100 });
  const items = [...first.data];
  const totalPages = Math.min(first.meta?.totalPages || 1, maxPages);
  for (let page = 2; page <= totalPages; page += 1) {
    const next = await fetcher({ ...params, page, limit: 100 });
    items.push(...next.data);
  }
  return items;
}

export const api = {
  // -------------------------------------------------------------- Authentification
  async login(phone, password) {
    const result = await request('POST', '/auth/login', { body: { phone, password }, auth: false });
    if (!['ADMIN', 'STATION_ADMIN'].includes(result?.user?.role)) {
      throw new ApiError(403, 'FORBIDDEN', 'Ce compte n’a pas les droits d’administration.');
    }
    storeTokens(result.tokens);
    return result.user;
  },
  me: () => request('GET', '/me'),
  logout: () => clearTokens(),

  // -------------------------------------------------------------- Tableau de bord
  stats: (params) => get('/admin/stats', params),

  // -------------------------------------------------------------- Stations et produits
  stations: (params) => get('/admin/stations', params),
  createStation: (body) => request('POST', '/admin/stations', { body }),
  updateStation: (stationId, body) => request('PATCH', `/admin/stations/${stationId}`, { body }),
  updateStationProduct: (stationId, productId, body) => request('PUT', `/stations/${stationId}/products/${productId}`, { body }),

  // -------------------------------------------------------------- Agents
  agents: (params) => get('/admin/agents', params),
  createAgent: (body) => request('POST', '/admin/agents', { body }),

  // -------------------------------------------------------------- Réservations
  reservations: (params) => get('/admin/reservations', params),

  // -------------------------------------------------------------- Transactions
  transactions: (params) => get('/admin/transactions', params),

  // -------------------------------------------------------------- Remboursements
  refundRequests: (params) => get('/admin/refund-requests', params),
  updateRefundRequest: (id, status) => request('PATCH', `/admin/refund-requests/${id}`, { body: { status } }),

  // -------------------------------------------------------------- Journal d'audit
  audit: (params) => get('/admin/audit', params),

  // -------------------------------------------------------------- Utilisateurs
  users: (params) => get('/admin/users', params),
  user: (userId) => get(`/admin/users/${userId}`),
  createUser: (body) => request('POST', '/admin/users', { body }),
  updateUser: (userId, body) => request('PATCH', `/admin/users/${userId}`, { body }),
};

export default api;
