"use client";

import { useState } from "react";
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
import { CATEGORIES, CATEGORIES_SHOWN, type Category } from "@/lib/categories";
import type { CategorySel } from "@/lib/types";
import { fieldButtonClass } from "./field";

/** Keeps graph8's order: names starting with the text first, then names containing it. */
function matchCategories(query: string): Category[] {
  const q = query.trim().toLowerCase();
  if (!q) return CATEGORIES;
  const starts: Category[] = [];
  const contains: Category[] = [];
  for (const c of CATEGORIES) {
    const label = c.label.toLowerCase();
    if (label.startsWith(q)) starts.push(c);
    else if (label.includes(q)) contains.push(c);
  }
  return [...starts, ...contains];
}

export function CategoryPicker({
  value,
  onChange,
}: {
  value: CategorySel | null;
  onChange: (value: CategorySel | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const matches = matchCategories(search);
  const shown = matches.slice(0, CATEGORIES_SHOWN);

  function choose(next: Category) {
    onChange({ type: next.type, label: next.label });
    setOpen(false);
    setSearch("");
  }

  return (
    <div className="relative">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" aria-label="Category" className={fieldButtonClass}>
            {value ? (
              <span className="truncate pr-6">{value.label}</span>
            ) : (
              <span className="text-muted-foreground">Add category…</span>
            )}
            <ChevronDownIcon className="ml-auto size-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder="Search categories…"
              value={search}
              onValueChange={setSearch}
            />
            <CommandList className="max-h-[360px]">
              <CommandEmpty>
                No matching category. Use the Keyword box to search for anything else.
              </CommandEmpty>
              {shown.length ? (
                <CommandGroup>
                  {shown.map((c) => (
                    <CommandItem
                      key={c.label}
                      value={c.label}
                      data-checked={value?.label === c.label}
                      onSelect={() => choose(c)}
                      className="py-2 text-[15px]"
                    >
                      <span className="truncate">{c.label}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}
            </CommandList>
            {matches.length > shown.length ? (
              <p className="border-t px-3 py-2.5 text-[13px] text-muted-foreground">
                Showing {shown.length} of {matches.length} — keep typing to narrow.
              </p>
            ) : null}
          </Command>
        </PopoverContent>
      </Popover>
      {value ? (
        <button
          type="button"
          aria-label="Clear category"
          onClick={() => onChange(null)}
          className="absolute top-1/2 right-9 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}
