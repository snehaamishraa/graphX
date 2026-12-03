"use client";

import { useState } from "react";
import { LoaderCircleIcon, MapPinIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  LOOKUP_MAX_CALLS,
  LOOKUP_SIZES,
  type LookupInput,
  type LookupSize,
} from "@/lib/lookup";
import { Segmented } from "./segmented";

const SIZE_OPTIONS = LOOKUP_SIZES.map((n) => ({ value: String(n), label: String(n) }));

const inputClass = "h-9 bg-input/20 px-3 text-[15px] md:text-[15px]";

/** graph8-style bar above the table: free-text category + place, fresh from Google. */
export function LiveLookupPanel({
  running,
  onRun,
  onClose,
}: {
  running: boolean;
  onRun: (input: LookupInput) => void;
  onClose: () => void;
}) {
  const [category, setCategory] = useState("");
  const [place, setPlace] = useState("");
  const [count, setCount] = useState<LookupSize>(20);
  const credits = LOOKUP_MAX_CALLS[count];
  const ready = Boolean(category.trim() && place.trim());

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || running) return;
    onRun({ category: category.trim(), place: place.trim(), count });
  }

  return (
    <form
      onSubmit={submit}
      aria-label="Live lookup"
      className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-xl border bg-card/30 px-5 py-4"
    >
      <div className="flex h-9 items-center gap-2 pr-1 text-[16px]">
        <MapPinIcon className="size-4 text-muted-foreground" />
        Live lookup
      </div>

      <label className="flex min-w-44 flex-1 flex-col gap-1.5">
        <span className="text-sm text-muted-foreground">Category</span>
        <Input
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="e.g. plumber"
          className={inputClass}
        />
      </label>

      <label className="flex min-w-44 flex-1 flex-col gap-1.5">
        <span className="text-sm text-muted-foreground">In</span>
        <Input
          value={place}
          onChange={(e) => setPlace(e.target.value)}
          placeholder="e.g. Austin, TX"
          className={inputClass}
        />
      </label>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm text-muted-foreground">Businesses</span>
        <Segmented
          label="How many businesses"
          value={String(count)}
          options={SIZE_OPTIONS}
          onChange={(value) => setCount(Number(value) as LookupSize)}
          className="w-40"
        />
      </div>

      <Tooltip>
        <TooltipTrigger asChild>
          <span className="flex h-9 cursor-default items-center text-[13px] text-muted-foreground">
            up to {credits} credit{credits === 1 ? "" : "s"}
          </span>
        </TooltipTrigger>
        <TooltipContent>
          1 credit = 1 Google Maps call. Your free key gets about 100 a day.
        </TooltipContent>
      </Tooltip>

      <Button
        type="submit"
        variant="outline"
        disabled={!ready || running}
        className="h-9 px-3.5 text-[15px]"
      >
        {running ? <LoaderCircleIcon className="animate-spin" /> : null}
        Run lookup
      </Button>

      <button
        type="button"
        aria-label="Close live lookup"
        onClick={onClose}
        className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <XIcon className="size-4" />
      </button>
    </form>
  );
}
