const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, "");

export const isApiConfigured = Boolean(apiBaseUrl);

export type ApiAccount = {
  id: string;
  email?: string | null;
  username: string;
  rank: string;
  role: string;
  avatar: string | null;
  status: string;
  createdAt: string;
};

export function getApiUrl(path: string) {
  if (!apiBaseUrl) {
    throw new Error("L’API Neon n’est pas encore configurée (EXPO_PUBLIC_API_URL).");
  }
  return new URL(path, `${apiBaseUrl}/`).toString();
}

export async function apiRequest<T>(
  path: string,
  token?: string | null,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(getApiUrl(path), {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message = body && typeof body === "object" && "error" in body && typeof body.error === "string"
      ? body.error
      : `Erreur API (${response.status}).`;
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
