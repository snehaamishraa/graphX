import type { Metadata } from "next";
import { LocalPage } from "@/components/local/local-page";
import { TopNav } from "@/components/top-nav";

export const metadata: Metadata = {
  title: "Local",
};

export default function Page() {
  // Only a yes/no goes to the browser — the key itself stays on the server.
  const live = Boolean(process.env.GOOGLE_MAPS_API_KEY?.trim());

  return (
    <div className="flex h-dvh flex-col">
      <TopNav active="local" />
      <LocalPage live={live} />
    </div>
  );
}
