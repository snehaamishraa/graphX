"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CategoryPicker } from "./category-picker";
import { Field } from "./field";
import { LocationPicker } from "./location-picker";
import { Segmented } from "./segmented";
import {
  COUNTRY_OPTIONS,
  RATING_OPTIONS,
  WITHIN_OPTIONS,
  locationModes,
  type ClientFilters,
  type QueryState,
  type WithinKey,
} from "./state";

const MUST_HAVE: { key: keyof ClientFilters; label: string }[] = [
  { key: "website", label: "Website" },
  { key: "phone", label: "Phone" },
  { key: "open", label: "Open (not closed)" },
  { key: "hideChains", label: "Hide chains" },
];

export function FiltersPanel({
  query,
  onQueryChange,
  keywordDraft,
  onKeywordDraftChange,
  onKeywordCommit,
  keywordRef,
  filters,
  onFiltersChange,
}: {
  query: QueryState;
  onQueryChange: (patch: Partial<QueryState>) => void;
  keywordDraft: string;
  onKeywordDraftChange: (value: string) => void;
  onKeywordCommit: () => void;
  keywordRef: React.Ref<HTMLInputElement>;
  filters: ClientFilters;
  onFiltersChange: (patch: Partial<ClientFilters>) => void;
}) {
  const isState = query.locationMode === "state";

  return (
    <aside
      aria-label="Filters"
      className="flex w-[320px] shrink-0 flex-col gap-5 overflow-y-auto rounded-xl border bg-card/40 p-4"
    >
      <Field
        label="Category"
        hint="Business category. For anything else, use the Keyword box."
      >
        <CategoryPicker value={query.category} onChange={(category) => onQueryChange({ category })} />
      </Field>

      <Field label="Location">
        <Segmented
          label="Country"
          value={query.country}
          options={COUNTRY_OPTIONS}
          onChange={(country) => onQueryChange({ country, location: null })}
        />
        <Segmented
          label="Location type"
          value={query.locationMode}
          options={locationModes(query.country)}
          onChange={(locationMode) =>
            onQueryChange({
              locationMode,
              location: null,
              within: locationMode === "state" ? "exact" : query.within,
            })
          }
        />
        <LocationPicker
          key={`${query.country}:${query.locationMode}`}
          country={query.country}
          mode={query.locationMode}
          value={query.location}
          onChange={(location) => onQueryChange({ location })}
        />
        <div className="flex items-center gap-3">
          <span className="text-[15px] text-muted-foreground">Within</span>
          <Select
            value={query.within}
            disabled={isState}
            onValueChange={(within) => onQueryChange({ within: within as WithinKey })}
          >
            <SelectTrigger
              aria-label="Search radius"
              className="flex-1 bg-input/20 text-[15px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {WITHIN_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Field>

      <Field
        label="Keyword"
        hint="Searched together with the category, e.g. “orthodontics”. Press Enter to search."
      >
        <Input
          ref={keywordRef}
          value={keywordDraft}
          placeholder='e.g. "orthodontics"'
          onChange={(e) => onKeywordDraftChange(e.target.value)}
          onBlur={onKeywordCommit}
          onKeyDown={(e) => {
            if (e.key === "Enter") onKeywordCommit();
          }}
          className="h-9 bg-input/20 px-3 text-[15px] md:text-[15px]"
        />
      </Field>

      <Field label="Rating">
        <Segmented
          label="Minimum rating"
          value={query.rating}
          options={RATING_OPTIONS}
          onChange={(rating) => onQueryChange({ rating })}
        />
      </Field>

      <div className="flex flex-col gap-2">
        <span className="text-sm text-muted-foreground">Must have</span>
        {MUST_HAVE.map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <Label htmlFor={`must-${key}`} className="text-sm font-normal text-foreground/85">
              {label}
            </Label>
            <Switch
              id={`must-${key}`}
              checked={filters[key]}
              onCheckedChange={(checked) => onFiltersChange({ [key]: checked })}
            />
          </div>
        ))}
      </div>
    </aside>
  );
}
