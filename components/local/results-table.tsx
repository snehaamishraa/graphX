"use client";

import { useState } from "react";
import Image from "next/image";
import { AlertTriangleIcon, MapPinIcon, StarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatLocation, hostname, initials, timeAgo } from "@/lib/format";
import type { Business } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ColumnsMenu } from "./columns-menu";
import { COLUMNS, type ColumnKey } from "./state";

export type TableView =
  | { kind: "empty" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "results" };

const DASH = <span className="text-muted-foreground">–</span>;

const headClass =
  "h-8 border-r bg-background px-3 text-[14px] font-normal text-muted-foreground shadow-[inset_0_-1px_0_var(--color-border)] last:border-r-0";
const cellClass = "border-r px-3 py-2.5 text-[14px] last:border-r-0";

const COLUMN_WIDTH: Record<ColumnKey, string> = {
  location: "min-w-[190px]",
  phone: "min-w-[150px]",
  website: "min-w-[190px]",
  rating: "w-[100px]",
  lastSeen: "min-w-[140px]",
  inList: "min-w-[130px]",
};

/** Website logo when the business has one, otherwise initials (like graph8). */
function BusinessAvatar({ b }: { b: Business }) {
  const [failed, setFailed] = useState(false);
  const host = hostname(b.website);
  if (!host || failed) {
    return (
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-md bg-foreground/85 text-[12px] font-semibold text-background"
      >
        {initials(b.name)}
      </span>
    );
  }
  return (
    <Image
      src={`/api/logo/${encodeURIComponent(host)}`}
      alt=""
      width={32}
      height={32}
      unoptimized
      onError={() => setFailed(true)}
      className="size-8 shrink-0 rounded-md bg-white object-contain p-[3px]"
    />
  );
}

function BusinessCell({ b }: { b: Business }) {
  return (
    <div className="flex w-[290px] min-w-0 items-center gap-3">
      <BusinessAvatar b={b} />
      <div className="min-w-0">
        <div className="truncate font-medium text-foreground">{b.name}</div>
        {b.categories.length ? (
          <div className="truncate text-[12.5px] text-muted-foreground">
            {b.categories.join(" · ")}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ColumnCell({
  column,
  b,
  fetchedAt,
  lists,
}: {
  column: ColumnKey;
  b: Business;
  fetchedAt: number;
  lists: string[] | undefined;
}) {
  switch (column) {
    case "location":
      return formatLocation(b) ?? DASH;
    case "phone":
      return b.phone ? <span className="font-mono text-[13.5px]">{b.phone}</span> : DASH;
    case "website": {
      const host = hostname(b.website);
      return host && b.website ? (
        <a
          href={b.website}
          target="_blank"
          rel="noopener noreferrer"
          className="block max-w-[230px] truncate hover:underline hover:underline-offset-4"
        >
          {host}
        </a>
      ) : (
        DASH
      );
    }
    case "rating":
      return b.rating != null ? (
        <span
          className="inline-flex items-center gap-1.5 tabular-nums"
          title={b.reviews != null ? `${b.reviews.toLocaleString()} reviews` : undefined}
        >
          <StarIcon className="size-4 text-muted-foreground" />
          {b.rating.toFixed(1)}
        </span>
      ) : (
        DASH
      );
    case "lastSeen":
      return <span className="text-foreground/85">{timeAgo(b.lastSeen, fetchedAt)}</span>;
    case "inList":
      return lists?.length ? (
        <span className="inline-block max-w-[160px] truncate rounded-md bg-muted px-2 py-0.5 text-xs">
          {lists[0]}
          {lists.length > 1 ? ` +${lists.length - 1}` : ""}
        </span>
      ) : (
        DASH
      );
  }
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid h-full min-h-72 place-items-center p-8 text-center">
      <div className="max-w-sm">{children}</div>
    </div>
  );
}

export function ResultsTable({
  view,
  onRetry,
  rows,
  loadedCount,
  source,
  ratingAvailable,
  fetchedAt,
  hasMore,
  loadingMore,
  onLoadMore,
  columns,
  onColumnChange,
  selected,
  onToggleRow,
  onToggleAll,
  listNames,
  live,
}: {
  view: TableView;
  onRetry: () => void;
  rows: Business[];
  loadedCount: number;
  source: "google" | "sample" | null;
  ratingAvailable: boolean;
  fetchedAt: number;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  columns: Record<ColumnKey, boolean>;
  onColumnChange: (key: ColumnKey, visible: boolean) => void;
  selected: Set<string>;
  onToggleRow: (id: string) => void;
  onToggleAll: () => void;
  listNames: Map<string, string[]>;
  live: boolean;
}) {
  const shown = COLUMNS.filter((c) => columns[c.key]);
  const selectedVisible = rows.filter((r) => selected.has(r.id)).length;
  const headerChecked =
    rows.length > 0 && selectedVisible === rows.length
      ? true
      : selectedVisible > 0
        ? ("indeterminate" as const)
        : false;

  const header = (
    <TableHeader className="sticky top-0 z-10 [&_tr]:border-b-0">
      <TableRow className="hover:bg-transparent">
        <TableHead className={cn(headClass, "w-12 pl-4")}>
          <Checkbox
            aria-label="Select all businesses"
            checked={headerChecked}
            disabled={view.kind !== "results" || rows.length === 0}
            onCheckedChange={onToggleAll}
          />
        </TableHead>
        <TableHead className={headClass}>Business</TableHead>
        {shown.map((c) => (
          <TableHead key={c.key} className={cn(headClass, COLUMN_WIDTH[c.key])}>
            {c.label}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );

  let body: React.ReactNode;
  if (view.kind === "empty") {
    body = (
      <Centered>
        <MapPinIcon className="mx-auto size-8 text-muted-foreground" />
        <p className="mt-3 font-medium">Choose a location to find businesses</p>
      </Centered>
    );
  } else if (view.kind === "error") {
    body = (
      <Centered>
        <AlertTriangleIcon className="mx-auto size-8 text-destructive" />
        <p className="mt-3 font-medium">Search didn’t work</p>
        <p className="mt-1.5 text-sm text-muted-foreground">{view.message}</p>
        <Button variant="outline" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      </Centered>
    );
  } else {
    body = (
      <table className="w-full min-w-[1080px] caption-bottom text-sm">
        {header}
        <TableBody>
          {view.kind === "loading"
            ? Array.from({ length: 10 }, (_, i) => (
                <TableRow key={i} className="hover:bg-transparent">
                  <TableCell className={cn(cellClass, "pl-4")}>
                    <div className="size-4 rounded bg-muted" />
                  </TableCell>
                  <TableCell className={cellClass}>
                    <div className="flex w-[290px] items-center gap-3">
                      <div className="size-8 animate-pulse rounded-md bg-muted" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-40 animate-pulse rounded bg-muted" />
                        <div className="h-3 w-28 animate-pulse rounded bg-muted/70" />
                      </div>
                    </div>
                  </TableCell>
                  {shown.map((c) => (
                    <TableCell key={c.key} className={cellClass}>
                      <div className="h-3 w-20 animate-pulse rounded bg-muted" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : null}

          {view.kind === "results" && rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={shown.length + 2} className="h-48 text-center">
                <p className="font-medium">No businesses match these filters</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Turn off some “Must have” filters{hasMore ? " or load more results" : ""}.
                </p>
              </TableCell>
            </TableRow>
          ) : null}

          {view.kind === "results"
            ? rows.map((b) => {
                const isSelected = selected.has(b.id);
                return (
                  <TableRow key={b.id} data-state={isSelected ? "selected" : undefined}>
                    <TableCell className={cn(cellClass, "pl-4")}>
                      <Checkbox
                        aria-label={`Select ${b.name}`}
                        checked={isSelected}
                        onCheckedChange={() => onToggleRow(b.id)}
                      />
                    </TableCell>
                    <TableCell className={cellClass}>
                      <BusinessCell b={b} />
                    </TableCell>
                    {shown.map((c) => (
                      <TableCell key={c.key} className={cellClass}>
                        <ColumnCell
                          column={c.key}
                          b={b}
                          fetchedAt={fetchedAt}
                          lists={listNames.get(b.id)}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })
            : null}
        </TableBody>
      </table>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden rounded-xl border bg-card/30">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-auto">{body}</div>
        <div className="flex h-12 shrink-0 items-center justify-between gap-4 border-t px-4 text-[13px] text-muted-foreground">
          <span className="truncate">
            {view.kind === "results" ? (
              <>
                {rows.length} of {loadedCount} businesses ·{" "}
                {source === "google" ? (
                  <>
                    Data from <span className="font-medium text-foreground/85">Google Maps</span>
                    {ratingAvailable ? null : " · Ratings aren’t included with this key"}
                  </>
                ) : (
                  "Sample data"
                )}
              </>
            ) : live ? (
              <>
                Data from <span className="font-medium text-foreground/85">Google Maps</span>
              </>
            ) : null}
          </span>
          {view.kind === "results" && hasMore ? (
            <Button variant="outline" size="sm" onClick={onLoadMore} disabled={loadingMore}>
              {loadingMore ? "Loading…" : "Load more"}
            </Button>
          ) : null}
        </div>
      </div>
      <ColumnsMenu columns={columns} onChange={onColumnChange} />
    </div>
  );
}
