const API_BASE = "http://localhost:9100";

const TOKEN_KEY = "garden_iot_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
  return data as T;
}

export type SensorReading = {
  deviceId: string;
  ts?: number;
  temperature: number;
  humidity: number;
  soilMoisture: number;
  light: number;
};

export const api = {
  register: (email: string, password: string) =>
    request<{ message?: string }>("/register", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  login: (email: string, password: string) =>
    request<{ token: string }>("/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  profile: () => request<{ email?: string; userId?: string }>("/profile"),
  logout: async () => {
    try {
      await request("/logout", { method: "POST" });
    } catch {}
    clearToken();
  },
  ingest: (payload: SensorReading) =>
    request<{ ok?: boolean }>("/sensor-data", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  history: (deviceId: string, limit = 20) =>
    request<SensorReading[] | { items: SensorReading[] }>(
      `/history?deviceId=${encodeURIComponent(deviceId)}&limit=${limit}`,
    ),
  statistics: (deviceId: string, limit = 50) =>
    request<Record<string, unknown>>(
      `/statistics?deviceId=${encodeURIComponent(deviceId)}&limit=${limit}`,
    ),
};

export function normalizeHistory(
  res: SensorReading[] | { items: SensorReading[] } | null | undefined,
): SensorReading[] {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray((res as { items?: SensorReading[] }).items))
    return (res as { items: SensorReading[] }).items;
  return [];
}

export { API_BASE };
