import { AppShell } from "@/components/layout/app-shell";

// One shared layout for every signed-in section, so the sidebar stays mounted
// while navigating (no reload flash between pages).
export default function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <AppShell>{children}</AppShell>;
}
