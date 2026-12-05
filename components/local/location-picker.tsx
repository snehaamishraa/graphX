"use client";

import { useEffect, useState } from "react";
import { ChevronDownIcon, XIcon } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Country, LocationMode, LocationSel } from "@/lib/types";
import { fieldButtonClass } from "./field";

const PLACEHOLDER: Record<Country, Record<LocationMode, string>> = {
  IN: { city: "Add city…", zip: "Add PIN code…", state: "Add state…" },
  US: { city: "Add city…", zip: "Add zip…", state: "Add state…" },
};

const SEARCH_HINT: Record<Country, Record<LocationMode, string>> = {
  IN: { city: "Search cities, e.g. Bokaro…", zip: "Type a PIN code…", state: "Search states…" },
  US: { city: "Search cities…", zip: "Type a ZIP code…", state: "Search states…" },
};

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function LocationPicker({
  country,
  mode,
  value,
  onChange,
}: {
  country: Country;
  mode: LocationMode;
  value: LocationSel | null;
  onChange: (value: LocationSel | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<LocationSel[]>([]);
  const [total, setTotal] = useState(0);

  // Suggestions come from free offline US / India data (/api/locations), not Google.
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ country, mode, q: search });
      fetch(`/api/locations?${params}`, { signal: controller.signal })
        .then((res) => res.json() as Promise<{ items?: LocationSel[]; total?: number }>)
        .then((data) => {
          setItems(data.items ?? []);
          setTotal(data.total ?? 0);
        })
        .catch(() => {});
    }, 120);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, country, mode, search]);

  function choose(next: LocationSel) {
    onChange(next);
    setOpen(false);
    setSearch("");
  }

  return (
    <div className="relative">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={PLACEHOLDER[country][mode].replace("…", "")}
            className={fieldButtonClass}
          >
            {value ? (
              <span className="truncate pr-6">{value.label}</span>
            ) : (
              <span className="text-muted-foreground">{PLACEHOLDER[country][mode]}</span>
            )}
            <ChevronDownIcon className="ml-auto size-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder={SEARCH_HINT[country][mode]}
              value={search}
              onValueChange={setSearch}
              inputMode={mode === "zip" ? "numeric" : undefined}
            />
            <CommandList className="max-h-[360px]">
              <CommandEmpty>
                {mode === "zip" && !search.trim()
                  ? `Start typing a ${country === "IN" ? "PIN" : "ZIP"} code.`
                  : "No matches."}
              </CommandEmpty>
              {items.length ? (
                <CommandGroup>
                  {items.map((item) => (
                    <CommandItem
                      key={`${item.mode}:${item.label}:${item.detail ?? ""}`}
                      value={`${item.label} ${item.detail ?? ""}`}
                      data-checked={value?.label === item.label && value.mode === item.mode}
                      onSelect={() => choose(item)}
                      className="py-2 text-[15px] [&>svg:last-child]:ml-0"
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate">{item.label}</span>
                        {item.detail ? (
                          <span className="truncate text-xs text-muted-foreground">
                            {item.detail}
                          </span>
                        ) : null}
                      </span>
                      {item.population ? (
                        <span
                          title={`Population: ${item.population.toLocaleString("en-US")}`}
                          className="ml-auto shrink-0 rounded-md bg-foreground/10 px-1.5 py-0.5 text-xs text-foreground/70 tabular-nums"
                        >
                          {compact.format(item.population)}
                        </span>
                      ) : null}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}
            </CommandList>
            {total > items.length ? (
              <p className="border-t px-3 py-2.5 text-[13px] text-muted-foreground">
                Showing {items.length} of {total.toLocaleString("en-US")} — keep typing to narrow.
              </p>
            ) : null}
          </Command>
        </PopoverContent>
      </Popover>
      {value ? (
        <button
          type="button"
          aria-label="Clear location"
          onClick={() => onChange(null)}
          className="absolute top-1/2 right-9 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}
