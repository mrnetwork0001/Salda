// Shared plumbing for the delivery providers (airtime, electricity, bank payouts).
// Every provider runs in its test (sandbox) mode unless its *_ENV variable says
// "live"; nothing here ever sends a real top-up or a real bank transfer in test mode.
//
// Server only.

export class ProviderError extends Error {
  constructor(
    message: string,
    /** True when trying again later could succeed (timeouts, 5xx). */
    readonly retry = false
  ) {
    super(message);
  }
}

/** fetch with a timeout, JSON in and out, and the provider's error text kept short. */
export async function callJson<T>(
  url: string,
  init: { method?: string; headers?: Record<string, string>; body?: unknown } = {}
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: { Accept: "application/json", ...(init.body === undefined ? {} : { "Content-Type": "application/json" }), ...init.headers },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch (err) {
    throw new ProviderError(`could not reach ${new URL(url).host} (${err instanceof Error ? err.message : err})`, true);
  }
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    // Not JSON: keep the text.
  }
  if (!res.ok) {
    const b = body as { message?: string; error?: string; response_description?: string; errorCode?: string } | string;
    const message =
      typeof b === "string" ? b.slice(0, 200) : b?.message || b?.response_description || b?.error || b?.errorCode || `HTTP ${res.status}`;
    throw new ProviderError(`${new URL(url).host} said: ${message}`, res.status >= 500 || res.status === 429);
  }
  return body as T;
}

export function digits(s: string): string {
  return s.replace(/\D/g, "");
}

/** Show the last four characters only: "•••• 0142". */
export function mask(s: string): string {
  const d = s.replace(/\s/g, "");
  return d.length <= 4 ? d : `•••• ${d.slice(-4)}`;
}
