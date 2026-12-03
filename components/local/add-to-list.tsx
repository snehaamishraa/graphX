"use client";

import { useState } from "react";
import { ListPlusIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { SavedList } from "@/lib/types";

export type ListTarget = { listId: string } | { name: string };

export function AddToListButton({
  selectedCount,
  lists,
  onAdd,
}: {
  selectedCount: number;
  lists: SavedList[];
  onAdd: (target: ListTarget) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const typed = name.trim();
  const exists = lists.some((l) => l.name.toLowerCase() === typed.toLowerCase());

  async function add(target: ListTarget) {
    setSaving(true);
    const ok = await onAdd(target);
    setSaving(false);
    if (ok) {
      setOpen(false);
      setName("");
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-8 gap-2 border-foreground/60 px-3 text-[15px] dark:border-foreground/60">
          <ListPlusIcon />
          Add to list
          {selectedCount > 0 ? (
            <span className="rounded-full bg-foreground px-1.5 text-xs font-semibold text-background tabular-nums">
              {selectedCount}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        {selectedCount === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            Tick businesses in the table first, then add them to a list.
          </p>
        ) : (
          <Command>
            <CommandInput placeholder="Find or create a list…" value={name} onValueChange={setName} />
            <CommandList>
              <CommandEmpty>No lists yet. Type a name to create one.</CommandEmpty>
              {typed && !exists ? (
                <CommandGroup>
                  <CommandItem
                    value={`__create ${typed}`}
                    disabled={saving}
                    onSelect={() => add({ name: typed })}
                  >
                    <PlusIcon />
                    Create “{typed}”
                  </CommandItem>
                </CommandGroup>
              ) : null}
              {lists.length ? (
                <CommandGroup heading={`Add ${selectedCount} to…`}>
                  {lists.map((l) => (
                    <CommandItem
                      key={l.id}
                      value={l.name}
                      disabled={saving}
                      onSelect={() => add({ listId: l.id })}
                      className="[&>svg:last-child]:ml-0"
                    >
                      <span className="truncate">{l.name}</span>
                      <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                        {l.placeIds.length}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}
            </CommandList>
          </Command>
        )}
      </PopoverContent>
    </Popover>
  );
}
