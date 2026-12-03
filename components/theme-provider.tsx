"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/** Light / Dark theme (dark by default, like graph8), remembered per browser. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}
