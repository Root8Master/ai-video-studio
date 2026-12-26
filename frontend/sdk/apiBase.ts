export const API = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000";

export async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API}${path}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const errorText = await res.text().catch(() => res.statusText);
    throw new Error(errorText || `API error: ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}
