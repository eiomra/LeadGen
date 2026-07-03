const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8765";

export async function apiGet<T = any>(path: string): Promise<T> {
  return apiRequest(path);
}

export async function apiPost<T = any>(path: string, body?: unknown): Promise<T> {
  return apiRequest(path, {
    method: "POST",
    body: JSON.stringify(body || {}),
  });
}

export async function apiPut<T = any>(path: string, body?: unknown): Promise<T> {
  return apiRequest(path, {
    method: "PUT",
    body: JSON.stringify(body || {}),
  });
}

export async function apiDelete<T = any>(path: string): Promise<T> {
  return apiRequest(path, { method: "DELETE" });
}

async function apiRequest<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `API request failed: ${response.status}`);
  }
  return data as T;
}
