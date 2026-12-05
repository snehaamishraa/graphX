"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { InfoIcon, ListFilterIcon, MapPinIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { LookupInput } from "@/lib/lookup";
import { SEARCH_EVENT } from "@/lib/nav";
import { hardNavigate } from "@/lib/navigation";
import type {
  SavedList,
  SearchErrorBody,
  SearchQuery,
  SearchResponse,
} from "@/lib/types";
import { AddToListButton, type ListTarget } from "./add-to-list";
import { FiltersPanel } from "./filters-panel";
import { LiveLookupPanel } from "./live-lookup-panel";
import { ResultsTable, type TableView } from "./results-table";
import {
  ALL_COLUMNS_ON,
  EMPTY_QUERY,
  NO_CLIENT_FILTERS,
  SAMPLE_START_LOCATION,
  SORT_OPTIONS,
  applyFilters,
  countActiveFilters,
  sortRows,
  toSearchQuery,
  type ClientFilters,
  type ColumnKey,
  type QueryState,
  type SortKey,
} from "./state";

type ResultState = SearchResponse & {
  key: string;
  /** The filter search behind these rows; null for Live lookup results. */
  query: SearchQuery | null;
  fetchedAt: number;
};

type LastAction = { kind: "filters" } | { kind: "lookup"; input: LookupInput };

type Status =
  | { kind: "idle" }
  | { kind: "loading"; lookup?: boolean }
  | { kind: "loading-more" }
  | { kind: "error"; message: string };

const SAMPLE_START_QUERY: QueryState = {
  ...EMPTY_QUERY,
  country: "US",
  location: SAMPLE_START_LOCATION,
};

/** The session expired: send the user back to the Subspace login. */
function signInAgain(): never {
  hardNavigate("/login");
  throw new Error("Please sign in again.");
}

async function requestSearch(
  query: SearchQuery,
  pageToken: string | null,
  signal: AbortSignal,
): Promise<SearchResponse> {
  const res = await fetch("/api/local/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...query, pageToken }),
    signal,
  });
  if (res.status === 401) signInAgain();
  const data = (await res.json().catch(() => null)) as SearchResponse | SearchErrorBody | null;
  if (!res.ok || !data || "error" in data) {
    throw new Error(data && "error" in data ? data.error : `Search failed (${res.status}).`);
  }
  return data;
}

async function requestLookup(
  input: LookupInput,
  signal: AbortSignal,
): Promise<SearchResponse & { calls: number }> {
  const res = await fetch("/api/local/lookup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
  if (res.status === 401) signInAgain();
  const data = (await res.json().catch(() => null)) as
    | (SearchResponse & { calls: number })
    | SearchErrorBody
    | null;
  if (!res.ok || !data || "error" in data) {
    throw new Error(data && "error" in data ? data.error : `Lookup failed (${res.status}).`);
  }
  return data;
}

const errorMessage = (err: unknown) =>
  err instanceof Error ? err.message : "Something went wrong.";

function SampleBanner() {
  return (
    <p className="flex items-start gap-2 rounded-lg border border-dashed px-3 py-2 text-[13px] text-muted-foreground">
      <InfoIcon className="mt-0.5 size-4 shrink-0" />
      <span>
        Showing made-up sample businesses. Add your free Google Maps Demo Key as{" "}
        <code className="font-mono text-foreground/90">GOOGLE_MAPS_API_KEY</code> in{" "}
        <code className="font-mono text-foreground/90">.env.local</code> and restart the
        server to see real ones.{" "}
        <a
          href="https://developers.google.com/maps/demo-key"
          target="_blank"
          rel="noopener noreferrer"
          className="text-foreground underline underline-offset-4"
        >
          Get a free key
        </a>
      </span>
    </p>
  );
}

export function LocalPage({ live }: { live: boolean }) {
  const [query, setQuery] = useState<QueryState>(live ? EMPTY_QUERY : SAMPLE_START_QUERY);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [filters, setFilters] = useState<ClientFilters>(NO_CLIENT_FILTERS);
  const [sort, setSort] = useState<SortKey>("rating");
  const [showFilters, setShowFilters] = useState(true);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [columns, setColumns] = useState<Record<ColumnKey, boolean>>(ALL_COLUMNS_ON);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [result, setResult] = useState<ResultState | null>(null);
  const [status, setStatus] = useState<Status>(live ? { kind: "idle" } : { kind: "loading" });
  const [lists, setLists] = useState<SavedList[]>([]);

  // Results for queries already run this session, so going back to an
  // earlier filter combination doesn't spend another Google call.
  const cacheRef = useRef(new Map<string, ResultState>());
  const abortRef = useRef<AbortController | null>(null);
  const lastActionRef = useRef<LastAction>({ kind: "filters" });
  const keywordRef = useRef<HTMLInputElement>(null);

  const showResult = useCallback((next: ResultState) => {
    cacheRef.current.set(next.key, next);
    setResult(next);
    setSelected(new Set());
    setStatus({ kind: "idle" });
  }, []);

  // Without a key, show sample businesses on first load.
  useEffect(() => {
    if (live) return;
    const query = toSearchQuery(SAMPLE_START_QUERY);
    if (!query) return;
    const controller = new AbortController();
    requestSearch(query, null, controller.signal)
      .then((data) =>
        showResult({ ...data, key: JSON.stringify(query), query, fetchedAt: Date.now() }),
      )
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setStatus({ kind: "error", message: errorMessage(err) });
      });
    return () => controller.abort();
  }, [live, showResult]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/lists", { signal: controller.signal })
      .then((res) => res.json() as Promise<{ lists?: SavedList[] }>)
      .then((data) => setLists(data.lists ?? []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  // ⌘K / the top search box jump to the keyword field.
  useEffect(() => {
    function focusKeyword() {
      setShowFilters(true);
      requestAnimationFrame(() => keywordRef.current?.focus());
    }
    window.addEventListener(SEARCH_EVENT, focusKeyword);
    return () => window.removeEventListener(SEARCH_EVENT, focusKeyword);
  }, []);

  function runSearch(next: QueryState, force = false) {
    abortRef.current?.abort();
    lastActionRef.current = { kind: "filters" };
    const sq = toSearchQuery(next);
    if (!sq) {
      setResult(null);
      setStatus({ kind: "idle" });
      return;
    }
    const key = JSON.stringify(sq);
    const cached = cacheRef.current.get(key);
    if (cached && !force) {
      setResult(cached);
      setSelected(new Set());
      setStatus({ kind: "idle" });
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus({ kind: "loading" });
    requestSearch(sq, null, controller.signal)
      .then((data) => showResult({ ...data, key, query: sq, fetchedAt: Date.now() }))
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setStatus({ kind: "error", message: errorMessage(err) });
      });
  }

  function updateQuery(patch: Partial<QueryState>) {
    const next = { ...query, ...patch };
    setQuery(next);
    runSearch(next);
  }

  function commitKeyword() {
    const keyword = keywordDraft.trim();
    if (keyword !== query.keyword) updateQuery({ keyword });
  }

  function runLookup(input: LookupInput) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    lastActionRef.current = { kind: "lookup", input };
    setStatus({ kind: "loading", lookup: true });
    requestLookup(input, controller.signal)
      .then((data) => {
        showResult({
          ...data,
          key: `lookup:${JSON.stringify(input)}`,
          query: null,
          fetchedAt: Date.now(),
        });
        if (data.source === "google") {
          toast.success(
            `Found ${data.rows.length} businesses · ${data.calls} credit${data.calls === 1 ? "" : "s"} used`,
          );
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setStatus({ kind: "error", message: errorMessage(err) });
      });
  }

  function retry() {
    const last = lastActionRef.current;
    if (last.kind === "lookup") runLookup(last.input);
    else runSearch(query, true);
  }

  function loadMore() {
    const current = result;
    if (!current?.nextPageToken || !current.query || status.kind !== "idle") return;
    const currentQuery = current.query;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus({ kind: "loading-more" });
    requestSearch(currentQuery, current.nextPageToken, controller.signal)
      .then((data) => {
        const known = new Set(current.rows.map((r) => r.id));
        showResult({
          ...current,
          rows: [...current.rows, ...data.rows.filter((r) => !known.has(r.id))],
          nextPageToken: data.nextPageToken,
          ratingAvailable: data.ratingAvailable,
          fetchedAt: Date.now(),
        });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setStatus({ kind: "idle" });
        toast.error(errorMessage(err));
      });
  }

  const visibleRows = useMemo(
    () => (result ? sortRows(applyFilters(result.rows, filters), sort) : []),
    [result, filters, sort],
  );

  const listNames = useMemo(() => {
    const byId = new Map<string, string[]>();
    for (const list of lists) {
      for (const id of list.placeIds) byId.set(id, [...(byId.get(id) ?? []), list.name]);
    }
    return byId;
  }, [lists]);

  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    const allSelected = visibleRows.length > 0 && visibleRows.every((r) => selected.has(r.id));
    setSelected(allSelected ? new Set() : new Set(visibleRows.map((r) => r.id)));
  }

  async function addToList(target: ListTarget): Promise<boolean> {
    const placeIds = [...selected];
    try {
      const res = await fetch("/api/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...target, placeIds }),
      });
      const data = (await res.json()) as {
        list?: SavedList;
        lists?: SavedList[];
        error?: string;
      };
      if (!res.ok || !data.list || !data.lists) {
        toast.error(data.error ?? "Couldn’t save the list.");
        return false;
      }
      setLists(data.lists);
      setSelected(new Set());
      toast.success(
        `Added ${placeIds.length} ${placeIds.length === 1 ? "business" : "businesses"} to “${data.list.name}”`,
      );
      return true;
    } catch {
      toast.error("Couldn’t save the list.");
      return false;
    }
  }

  const view: TableView =
    status.kind === "loading"
      ? { kind: "loading" }
      : status.kind === "error"
        ? { kind: "error", message: status.message }
        : result
          ? { kind: "results" }
          : { kind: "empty" };

  const activeFilters = countActiveFilters(query, filters);

  return (
    <div className="flex min-h-0 flex-1 gap-4 p-4">
      {showFilters ? (
        <FiltersPanel
          query={query}
          onQueryChange={updateQuery}
          keywordDraft={keywordDraft}
          onKeywordDraftChange={setKeywordDraft}
          onKeywordCommit={commitKeyword}
          keywordRef={keywordRef}
          filters={filters}
          onFiltersChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
        />
      ) : null}

      <section aria-label="Businesses" className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            aria-pressed={showFilters}
            onClick={() => setShowFilters((v) => !v)}
            className="h-8 gap-2 px-3 text-[15px]"
          >
            <ListFilterIcon />
            Filters
            {activeFilters > 0 ? (
              <span className="rounded-full bg-foreground px-1.5 text-xs font-semibold text-background tabular-nums">
                {activeFilters}
              </span>
            ) : null}
          </Button>
          <span className="ml-1 text-sm text-muted-foreground">Sort</span>
          <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
            <SelectTrigger
              aria-label="Sort by"
              className="w-40 bg-input/20 text-[15px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {SORT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="ml-auto flex items-center gap-2.5">
            <Button
              variant="outline"
              aria-expanded={lookupOpen}
              onClick={() => setLookupOpen((open) => !open)}
              className="h-8 gap-2 px-3 text-[15px]"
            >
              <MapPinIcon />
              Live lookup
            </Button>
            <AddToListButton selectedCount={selected.size} lists={lists} onAdd={addToList} />
          </div>
        </div>

        {lookupOpen ? (
          <LiveLookupPanel
            running={status.kind === "loading" && Boolean(status.lookup)}
            onRun={runLookup}
            onClose={() => setLookupOpen(false)}
          />
        ) : null}

        {result?.source === "sample" ? <SampleBanner /> : null}

        <ResultsTable
          view={view}
          onRetry={retry}
          rows={visibleRows}
          loadedCount={result?.rows.length ?? 0}
          source={result?.source ?? null}
          ratingAvailable={result?.ratingAvailable ?? true}
          fetchedAt={result?.fetchedAt ?? 0}
          hasMore={Boolean(result?.nextPageToken)}
          loadingMore={status.kind === "loading-more"}
          onLoadMore={loadMore}
          columns={columns}
          onColumnChange={(key, visible) => setColumns((prev) => ({ ...prev, [key]: visible }))}
          selected={selected}
          onToggleRow={toggleRow}
          onToggleAll={toggleAll}
          listNames={listNames}
          live={live}
        />
      </section>
    </div>
  );
}
