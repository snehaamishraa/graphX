"use client";

import Link from "next/link";
import { useEffect } from "react";
import {
  BellIcon,
  ChevronRightIcon,
  ListChecksIcon,
  MessageSquareIcon,
  PhoneIcon,
  SearchIcon,
} from "lucide-react";
import { toast } from "sonner";
import { ProfileMenu } from "@/components/profile-menu";
import { SEARCH_EVENT } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const ICON_ACTIONS = [
  { label: "Dialer", icon: PhoneIcon },
  { label: "Tasks", icon: ListChecksIcon },
  { label: "Inbox", icon: MessageSquareIcon },
] as const;

function NavLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-full items-center px-2.5 text-[15px] text-muted-foreground transition-colors hover:text-foreground",
        active &&
          "text-foreground after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-foreground",
      )}
    >
      {children}
    </Link>
  );
}

export function TopNav({ active }: { active: string }) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        window.dispatchEvent(new Event(SEARCH_EVENT));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="flex h-[70px] shrink-0 items-center gap-6 border-b px-5">
      <Link
        href="/data/local"
        aria-label="GraphX home"
        title="GraphX"
        className="flex shrink-0 items-center"
      >
        <span className="grid size-8 place-items-center rounded-lg bg-linear-to-br from-brand to-brand-2 text-[13px] font-bold tracking-tight text-white shadow-sm">
          GX
        </span>
      </Link>

      <nav className="flex h-full min-w-0 items-center gap-1 overflow-x-auto">
        <div className="flex h-full items-center">
          <Link
            href="/data/local"
            className="rounded-md px-2 py-1 text-[15px] text-foreground transition-colors hover:bg-muted"
          >
            Data
          </Link>
          <ChevronRightIcon className="size-4 text-muted-foreground" />
          <NavLink href="/data/local" active={active === "local"}>
            Local
          </NavLink>
        </div>
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(SEARCH_EVENT))}
          className="mr-2 flex h-9 items-center gap-2 rounded-lg border bg-input/20 pr-1.5 pl-3 text-sm text-muted-foreground transition-colors hover:bg-input/40 hover:text-foreground"
        >
          <SearchIcon className="size-4" />
          <span className="pr-6">Search</span>
          <kbd className="rounded border bg-muted px-1.5 font-mono text-[11px]">⌘</kbd>
          <kbd className="rounded border bg-muted px-1.5 font-mono text-[11px]">K</kbd>
        </button>

        {ICON_ACTIONS.map(({ label, icon: Icon }) => (
          <Tooltip key={label}>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={label}
                onClick={() => toast(`${label} is coming soon`)}
                className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Icon className="size-[18px]" />
              </button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        ))}

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label="Notifications, 9 unread"
              onClick={() => toast("Notifications are coming soon")}
              className="relative grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <BellIcon className="size-[18px]" />
              <span className="absolute top-0.5 right-0.5 grid size-4 place-items-center rounded-full bg-destructive text-[10px] font-semibold text-white">
                9
              </span>
            </button>
          </TooltipTrigger>
          <TooltipContent>Notifications</TooltipContent>
        </Tooltip>

        <ProfileMenu />
      </div>
    </header>
  );
}
