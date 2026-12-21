import type { FetchState } from "./types";

const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_RETRIES = 3;

export function buildUserAgent(): string {
  const siteUrl = process.env.SITE_URL?.trim() || "https://thetechgazette.example";
  const contactEmail = process.env.CONTACT_EMAIL?.trim() || "editorial@tomorrowinc.example";
  return `TechGazetteBot/0.1 (+${siteUrl}; ${contactEmail})`;
}

export function parseRetryAfterMs(headerValue: string | null, nowMs: number = Date.now()): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 60_000);
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, Math.min(dateMs - nowMs, 60_000));
  }
  return null;
}

export interface FetchWithRetryOptions {
  state?: FetchState;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
}

export interface HttpFetchResult {
  status: number;
  notModified: boolean;
  body: string;
  state: FetchState;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

class NonRetryableHttpError extends Error {}

export async function fetchWithRetry(
  url: string,
  options: FetchWithRetryOptions = {},
): Promise<HttpFetchResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRetries = options.maxRetries ?? MAX_RETRIES;
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleepImpl = options.sleepImpl ?? defaultSleep;

  const headers = new Headers({
    "User-Agent": buildUserAgent(),
    Accept: "application/rss+xml, application/atom+xml, application/xml, application/json, text/xml;q=0.9, */*;q=0.5",
    ...(options.headers ?? {}),
  });

  if (options.state?.etag) {
    headers.set("If-None-Match", options.state.etag);
  }
  if (options.state?.lastModified) {
    headers.set("If-Modified-Since", options.state.lastModified);
  }

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetchImpl(url, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });

      const nextState: FetchState = {
        etag: response.headers.get("etag") ?? options.state?.etag ?? null,
        lastModified: response.headers.get("last-modified") ?? options.state?.lastModified ?? null,
      };

      if (response.status === 304) {
        return {
          status: 304,
          notModified: true,
          body: "",
          state: nextState,
        };
      }

      if (response.status === 429 || response.status >= 500) {
        if (attempt < maxRetries) {
          const retryMs =
            parseRetryAfterMs(response.headers.get("retry-after")) ??
            Math.min(1000 * 2 ** attempt, 10_000);
          await sleepImpl(retryMs);
          continue;
        }
        throw new Error(`HTTP ${response.status} from ${url}`);
      }

      if (!response.ok) {
        throw new NonRetryableHttpError(`HTTP ${response.status} from ${url}`);
      }

      const body = await response.text();
      return {
        status: response.status,
        notModified: false,
        body,
        state: nextState,
      };
    } catch (err) {
      if (err instanceof NonRetryableHttpError) {
        throw err;
      }
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxRetries) {
        await sleepImpl(Math.min(1000 * 2 ** attempt, 10_000));
        continue;
      }
    }
  }

  throw lastError ?? new Error(`Failed to fetch ${url}`);
}

/**
 * Single-connection pacing gate for arXiv legacy feeds/APIs:
 * enforces at least 3,000 ms between consecutive arXiv requests.
 */
export class ArxivRateLimiter {
  private lastRequestMs = 0;

  constructor(
    private readonly minIntervalMs: number = 3000,
    private readonly nowImpl: () => number = () => Date.now(),
    private readonly sleepImpl: (ms: number) => Promise<void> = defaultSleep,
  ) {}

  async waitForSlot(): Promise<number> {
    const now = this.nowImpl();
    if (this.lastRequestMs === 0) {
      this.lastRequestMs = now;
      return 0;
    }
    const elapsed = now - this.lastRequestMs;
    const waitMs = Math.max(0, this.minIntervalMs - elapsed);
    if (waitMs > 0) {
      await this.sleepImpl(waitMs);
    }
    this.lastRequestMs = this.nowImpl();
    return waitMs;
  }
}

export const sharedArxivLimiter = new ArxivRateLimiter();
