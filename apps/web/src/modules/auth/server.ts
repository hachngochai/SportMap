import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient, type User } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { authConfig, hasAuthCookie } from "./config";
import { readFreshAccessToken } from "./cookie-session";
import { parseSessionBoundary, sessionBoundaryCookie } from "./session-boundary";

type RpcError = { code?: string; message: string; details?: unknown; hint?: unknown; status?: number };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type RpcResult<T = any> = { data: T; error: RpcError | null; status: number };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type RpcCall<T = any> = PromiseLike<RpcResult<T>> & {
  abortSignal(signal: AbortSignal): RpcCall<T>;
};

export type AuthReadClient = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc<T = any>(fn: string, args?: Record<string, unknown>): RpcCall<T>;
  auth: {
    getUser(): Promise<{ data: { user: User | null }; error: RpcError | null }>;
    getSession(): Promise<{ data: { session: { access_token: string } | null }; error: RpcError | null }>;
  };
};

// Lightweight per-request client for Server Components when the session cookie
// is absent (guest) or holds a clearly valid JWT. Avoids instantiating the full
// @supabase/ssr + @supabase/supabase-js SDK on the Worker's 10 ms CPU budget.
function makeLightReadClient(config: NonNullable<ReturnType<typeof authConfig>>, token: string | null): AuthReadClient {
  const bearer = "Bearer " + (token ?? config.key);
  let userPromise: Promise<{ data: { user: User | null }; error: RpcError | null }> | null = null;

  async function runRpc<T>(fn: string, args: Record<string, unknown> | undefined, signal?: AbortSignal): Promise<RpcResult<T>> {
    try {
      const response = await fetch(config.url + "/rest/v1/rpc/" + encodeURIComponent(fn), {
        method: "POST",
        headers: { apikey: config.key, Authorization: bearer, "Content-Type": "application/json" },
        body: JSON.stringify(args ?? {}),
        cache: "no-store",
        signal,
      });
      const text = response.status === 204 ? "" : await response.text();
      let parsed: unknown = null;
      if (text) {
        try { parsed = JSON.parse(text); } catch { parsed = null; }
      }
      if (response.ok) return { data: parsed as T, error: null, status: response.status };
      const body = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : null;
      return {
        data: null as T,
        error: {
          code: typeof body?.code === "string" ? body.code : undefined,
          message: typeof body?.message === "string" ? body.message : response.statusText || "RPC error",
          details: body?.details,
          hint: body?.hint,
          status: response.status,
        },
        status: response.status,
      };
    } catch (error) {
      return {
        data: null as T,
        error: { message: error instanceof Error ? error.message : "Network error" },
        status: 0,
      };
    }
  }

  function rpc<T = unknown>(fn: string, args?: Record<string, unknown>): RpcCall<T> {
    let signal: AbortSignal | undefined;
    let promise: Promise<RpcResult<T>> | null = null;
    const execute = () => (promise ??= runRpc<T>(fn, args, signal));
    const call: RpcCall<T> = {
      abortSignal(next: AbortSignal) {
        signal = next;
        return call;
      },
      then(onfulfilled, onrejected) {
        return execute().then(onfulfilled, onrejected);
      },
    };
    return call;
  }

  return {
    rpc,
    auth: {
      getUser() {
        if (!token) return Promise.resolve({ data: { user: null }, error: null });
        return (userPromise ??= (async () => {
          try {
            const response = await fetch(config.url + "/auth/v1/user", {
              method: "GET",
              headers: { apikey: config.key, Authorization: bearer },
              cache: "no-store",
            });
            if (!response.ok) {
              await response.text().catch(() => {});
              return { data: { user: null }, error: { message: response.statusText || "Unauthorized", status: response.status } };
            }
            const user = await response.json() as User;
            return { data: { user }, error: null };
          } catch (error) {
            return { data: { user: null }, error: { message: error instanceof Error ? error.message : "Auth unavailable" } };
          }
        })());
      },
      getSession() {
        return Promise.resolve({ data: { session: token ? { access_token: token } : null }, error: null });
      },
    },
  };
}

async function makeServerSdkClient(writeCookies: boolean) {
  const config = authConfig();
  if (!config) return null;
  const cookieStore = await cookies();

  return createServerClient(config.url, config.key, {
    cookieOptions: config.cookieOptions,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(updates) {
        // Server Components cannot write cookies. The proxy refreshes them first.
        if (!writeCookies) return;
        for (const { name, value, options } of updates) cookieStore.set(name, value, options);
      },
    },
  });
}

async function makeReadAuthClient(): Promise<AuthReadClient | null> {
  const config = authConfig();
  if (!config) return null;
  const allCookies = (await cookies()).getAll();
  if (!hasAuthCookie(allCookies)) return makeLightReadClient(config, null);
  const freshToken = readFreshAccessToken(allCookies);
  if (freshToken) return makeLightReadClient(config, freshToken);
  return makeServerSdkClient(false) as Promise<AuthReadClient | null>;
}

const readAuthClient = cache(() => makeReadAuthClient());

export function createAuthClient(options: { writeCookies: true }): Promise<ReturnType<typeof createServerClient> | null>;
export function createAuthClient(options?: { writeCookies?: false }): Promise<AuthReadClient | null>;
export function createAuthClient({ writeCookies = false } = {}) {
  return writeCookies ? makeServerSdkClient(true) : readAuthClient();
}

// Recovery credentials stay in this request's memory. Verifying a reset OTP must
// not replace the browser session or log the user in before the password is saved.
export function createRecoveryClient() {
  const config = authConfig();
  return config ? createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: "implicit" },
  }) : null;
}

export const getSessionAccess = cache(async () => {
  if (!hasAuthCookie((await cookies()).getAll())) return { status: "guest" } as const;
  const client = await createAuthClient();
  if (!client) return { status: "guest" } as const;
  const [{ data }, access] = await Promise.all([
    client.auth.getUser(),
    client.rpc("sportmap_account_access"),
  ]);
  if (!data.user) return { status: "guest" } as const;
  if (access.error) throw new Error("Unable to verify account access");
  return access.data === true ? { status: "allowed", user: data.user } as const : { status: "restricted" } as const;
});

export async function getSessionUser() {
  const access = await getSessionAccess();
  return access.status === "allowed" ? access.user : null;
}

export async function allowsAuthMutation() {
  const config = authConfig();
  return config !== null && (await headers()).get("origin") === config.origin;
}

export async function readSessionBoundary() {
  return parseSessionBoundary((await cookies()).get(sessionBoundaryCookie)?.value);
}

export async function rotateSessionBoundary() {
  const config = authConfig();
  if (!config) return;
  // This marker carries no identity or authority. Tabs can read it to discard
  // content from an earlier session while the auth cookies stay HttpOnly.
  const { secure, sameSite, path } = config.cookieOptions;
  (await cookies()).set(sessionBoundaryCookie, crypto.randomUUID(), { secure, sameSite, path });
}

export async function clearBrowserSession() {
  const config = authConfig();
  if (!config) return;
  const store = await cookies();
  const session = store.getAll().filter(cookie => hasAuthCookie([cookie]));
  if (!session.length) return;
  for (const { name } of session) store.set(name, "", { ...config.cookieOptions, maxAge: 0 });
  await rotateSessionBoundary();
}
