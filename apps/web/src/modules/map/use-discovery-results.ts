"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {requestDeadline} from "../ui/request-deadline";
type SearchError = "region" | "time" | "invalid" | "cursor" | "unavailable";
export type ResultSnapshot<Result> = { scope: string; savedAt: number; response: Result };

type SearchPage = { results: unknown[]; hasMore: boolean; nextCursor?: string };
type DiscoveryEndpoint = "games" | "venues" | "recommendations";

// Public-only bounded LRU response cache for instant tab & sport pill switching (never caches private recommendations).
const publicPageCache = new Map<string, { at: number; response: SearchPage }>();
const PUBLIC_CACHE_TTL_MS = 60_000;
function readPublicCache<Result extends SearchPage>(endpoint: DiscoveryEndpoint, scope: string): Result | undefined {
  if (endpoint === "recommendations") return undefined;
  const hit = publicPageCache.get(`${endpoint}:${scope}`);
  if (!hit || Date.now() - hit.at > PUBLIC_CACHE_TTL_MS) return undefined;
  return hit.response as Result;
}
function writePublicCache(endpoint: DiscoveryEndpoint, scope: string, response: SearchPage) {
  if (endpoint === "recommendations") return;
  const key = `${endpoint}:${scope}`;
  publicPageCache.delete(key);
  publicPageCache.set(key, { at: Date.now(), response });
  while (publicPageCache.size > 24) publicPageCache.delete(publicPageCache.keys().next().value!);
}
type State<Input, Result> = {
  query: Input;
  attempt: number;
  response?: Result;
  error?: SearchError;
  savedAt?: number;
};

export async function requestDiscoveryPage<Result>(endpoint: DiscoveryEndpoint, body: object, signal: AbortSignal, timeout = 15_000):
  Promise<{ response: Result } | { error: SearchError }> {
  const deadline = requestDeadline(signal, timeout);
  try {
    const result = await fetch("/api/discovery/" + endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: deadline.signal,
    });
    if (result.ok) return { response: await result.json() as Result };
    const failure = await result.json().catch(() => null);
    if (failure?.reason === "invalid_time") return { error: "time" };
    return { error: failure?.error === "region_unavailable"?"region":failure?.error === "invalid_cursor" ? "cursor" : result.status === 400 ? "invalid" : "unavailable" };
  } catch {
    return { error: "unavailable" };
  } finally {
    deadline.dispose();
  }
}

export function useDiscoveryResults<Input extends object, Result extends SearchPage>(
  endpoint: DiscoveryEndpoint, query: Input | null, keyFor: (row: Result["results"][number]) => string,
  initial: Result | null = null, fetchOnMount = false, snapshot?: ResultSnapshot<Result>,
  initialError?: SearchError,
) {
  const scope = JSON.stringify(query);
  const validSnapshot = snapshot?.scope === scope && Date.now() - snapshot.savedAt < 9 * 60_000 ? snapshot : undefined;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State<Input, Result> | null>(() =>
    validSnapshot && query !== null ? { query, attempt: 0, response: validSnapshot.response, savedAt: validSnapshot.savedAt }
      : query !== null && !fetchOnMount && initialError ? { query, attempt: 0, error: initialError }
      : initial !== null && query !== null && !fetchOnMount ? { query, attempt: 0, response: initial, savedAt: Date.now() } : null);
  const lastCompleted = useRef(state);
  // A return snapshot restores one navigation, rather than becoming a cache
  // that silently replaces later searches or an explicit refresh.
  const consumedSnapshots = useRef(new WeakSet(snapshot ? [snapshot] : []));
  const appendRequest = useRef<AbortController | null>(null);
  const [append, setAppend] = useState<{ base: State<Input, Result>; request?: AbortController; error?: SearchError } | null>(null);

  useEffect(() => {
    const returning = snapshot !== undefined && !consumedSnapshots.current.has(snapshot);
    if (snapshot) consumedSnapshots.current.add(snapshot);
    if (query === null) return;
    const controller = new AbortController();
    if (lastCompleted.current?.query !== query || lastCompleted.current.attempt !== attempt) {
      const cached = attempt === 0 ? readPublicCache<Result>(endpoint, scope) : undefined;
      if (validSnapshot && returning && (lastCompleted.current?.attempt ?? 0) === attempt) {
        const next = { query, attempt, response: validSnapshot.response, savedAt: validSnapshot.savedAt };
        lastCompleted.current = next;
        setState(next);
      } else if (cached) {
        const next = { query, attempt, response: cached, savedAt: Date.now() };
        lastCompleted.current = next;
        setState(next);
      } else void requestDiscoveryPage<Result>(endpoint, query, controller.signal).then((result) => {
        if (controller.signal.aborted) return;
        if ("response" in result) writePublicCache(endpoint, scope, result.response);
        const next = { query, attempt, savedAt: Date.now(), ...result };
        lastCompleted.current = next;
        setState(next);
      });
    }
    return () => {
      controller.abort();
      appendRequest.current?.abort();
      appendRequest.current = null;
    };
  }, [endpoint, query, attempt, snapshot]);

  const current = state?.query === query && state.attempt === attempt;
  const more = current && append?.base === state ? append : null;

  async function loadMore() {
    if (!current || !query || !state.response?.nextCursor || appendRequest.current) return;
    const controller = new AbortController();
    appendRequest.current = controller;
    setAppend({ base: state, request: controller });
    const page = await requestDiscoveryPage<Result>(endpoint, { ...query, cursor: state.response.nextCursor }, controller.signal);
    if (controller.signal.aborted) return;
    appendRequest.current = null;
    if ("error" in page) {
      setAppend({ base: state, error: page.error });
      return;
    }
    const rows = new Map(state.response.results.map((row) => [keyFor(row), row]));
    for (const row of page.response.results) rows.set(keyFor(row), row);
    const next = { query, attempt, savedAt: state.savedAt, response: { ...page.response, results: [...rows.values()] } };
    lastCompleted.current = next;
    setState(next);
    setAppend(null);
  }

  const completedSnapshot = useMemo(() => current && state.response && state.savedAt !== undefined
    ? { scope, savedAt: state.savedAt, response: state.response } : undefined, [current, scope, state]);
  return {
    snapshot: completedSnapshot,
    response: current ? state.response : undefined,
    previousResponse: state?.response,
    loading: query !== null && !current,
    error: current ? state.error : undefined,
    loadingMore: more?.request?.signal.aborted === false,
    moreError: more?.error,
    loadMore,
    retry() {
      setAttempt((count) => count + 1);
    },
  };
}
