import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { auth, signOut } from "@/auth";
import { DashboardSidebar } from "./dashboard-sidebar";

async function Shell({ children }: { children: React.ReactNode }) {
  await connection();
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen bg-slate-100">
      <DashboardSidebar role={session.user.role} />

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-end gap-4 border-b border-slate-200 bg-white px-6 py-3">
          <p className="text-sm text-slate-600">
            {session.user.name}
            <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              {session.user.role}
            </span>
          </p>

          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button
              type="submit"
              className="rounded-lg bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700"
            >
              Sign Out
            </button>
          </form>
        </div>

        {children}
      </div>
    </div>
  );
}

/** Auth-protected layout with sidebar, used by every dashboard section. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading...</div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
