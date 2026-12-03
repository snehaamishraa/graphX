"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import {
  BookOpenIcon,
  Building2Icon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  LayersIcon,
  LogOutIcon,
  MoonIcon,
  SettingsIcon,
  StoreIcon,
  UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { hardNavigate } from "@/lib/navigation";
import { cn } from "@/lib/utils";

type Me = {
  user: { name: string | null; email: string | null; phone: string };
  credits: number;
};

function initialsOf(me: Me | null): string {
  const name = me?.user.name?.trim();
  if (name) {
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");
  }
  return me?.user.phone.slice(-2) ?? "";
}

function Avatar({ me, className }: { me: Me | null; className?: string }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-linear-to-br from-brand/85 to-brand-2/85 font-semibold text-white",
        className,
      )}
    >
      {initialsOf(me) || <UserIcon className="size-4" />}
    </span>
  );
}

const comingSoon = (label: string) => () => toast(`${label} is coming soon`);

/** Avatar menu like graph8's: account, credits, links, theme, workspace, sign out. */
export function ProfileMenu() {
  const [me, setMe] = useState<Me | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { signal: controller.signal })
      .then((res) => {
        if (res.status === 401) hardNavigate("/login");
        return res.ok ? (res.json() as Promise<Me>) : null;
      })
      .then((data) => {
        if (data) setMe(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    hardNavigate("/login");
  }

  const title = me?.user.email || me?.user.phone || "Your account";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Account menu"
            className="ml-1.5 rounded-full ring-2 ring-border outline-none focus-visible:ring-ring"
          >
            <Avatar me={me} className="size-9 text-[13px]" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={8} className="w-72 p-1.5">
          <div className="flex items-center gap-3 px-2 pt-2 pb-1.5">
            <Avatar me={me} className="size-10 text-sm" />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-medium">{title}</p>
              {me?.user.name ? (
                <p className="truncate text-xs text-muted-foreground">{me.user.name}</p>
              ) : null}
            </div>
          </div>
          <p className="px-2 pb-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground tabular-nums">{me ? me.credits : "–"}</span>{" "}
            credits
          </p>
          <DropdownMenuSeparator />

          <DropdownMenuItem onSelect={() => setProfileOpen(true)}>
            <UserIcon /> Profile
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={comingSoon("My wiki")}>
            <BookOpenIcon /> My wiki
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={comingSoon("Settings")}>
            <SettingsIcon /> Settings
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={comingSoon("Marketplace")}>
            <StoreIcon /> Marketplace
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={comingSoon("Agency")}>
            <Building2Icon /> Agency
          </DropdownMenuItem>

          <div className="flex items-center gap-1.5 px-1.5 py-1 text-sm">
            <MoonIcon className="size-4 text-muted-foreground" />
            <span>Theme</span>
            <div role="radiogroup" aria-label="Theme" className="ml-auto flex rounded-md bg-muted p-0.5 text-xs">
              {(["light", "dark"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={theme === value}
                  onClick={() => setTheme(value)}
                  className={cn(
                    "rounded px-2 py-0.5 capitalize text-muted-foreground transition-colors",
                    theme === value && "bg-background text-foreground shadow-sm",
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
          <DropdownMenuSeparator />

          <DropdownMenuItem onSelect={comingSoon("Help")}>
            <span className="size-4" aria-hidden />
            Help
            <ChevronRightIcon className="ml-auto text-muted-foreground" />
          </DropdownMenuItem>
          <DropdownMenuSeparator />

          <DropdownMenuItem onSelect={() => toast("GraphX is your only workspace")}>
            <LayersIcon /> GraphX
            <ChevronsUpDownIcon className="ml-auto text-muted-foreground" />
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void signOut()}>
            <LogOutIcon /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Profile</DialogTitle>
            <DialogDescription>Signed in with your Subspace account.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-3">
            <Avatar me={me} className="size-12 text-base" />
            <div className="min-w-0">
              <p className="truncate font-medium">{me?.user.name || "No name on your Subspace profile"}</p>
              <p className="truncate text-sm text-muted-foreground">{me?.user.phone}</p>
            </div>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Email</dt>
            <dd className="truncate">{me?.user.email || "–"}</dd>
            <dt className="text-muted-foreground">Phone</dt>
            <dd>{me?.user.phone || "–"}</dd>
            <dt className="text-muted-foreground">Credits today</dt>
            <dd className="tabular-nums">{me ? me.credits : "–"}</dd>
          </dl>
        </DialogContent>
      </Dialog>
    </>
  );
}
