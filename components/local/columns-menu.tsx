"use client";

import { LayoutGridIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { COLUMNS, type ColumnKey } from "./state";

/** The thin vertical "Columns" tab on the right edge of the table. */
export function ColumnsMenu({
  columns,
  onChange,
}: {
  columns: Record<ColumnKey, boolean>;
  onChange: (key: ColumnKey, visible: boolean) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex w-9 shrink-0 flex-col items-center gap-2 border-l py-3 text-[13px] text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground aria-expanded:bg-muted/50 aria-expanded:text-foreground"
        >
          <LayoutGridIcon className="size-4" />
          <span className="[writing-mode:vertical-rl]">Columns</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="left" align="start" className="w-48">
        <DropdownMenuLabel>Show columns</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {COLUMNS.map((c) => (
          <DropdownMenuCheckboxItem
            key={c.key}
            checked={columns[c.key]}
            onCheckedChange={(checked) => onChange(c.key, checked)}
            onSelect={(e) => e.preventDefault()}
          >
            {c.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
