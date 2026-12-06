"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Employees", href: "/employees" },
  { label: "Departments", href: "/departments" },
  { label: "Attendance", href: "/attendance" },
  { label: "Leave Management", href: "/leaves" },
  { label: "Schedule", href: "/schedule" },
  { label: "Payroll", href: "/payroll" },
  { label: "Onboarding", href: "/onboarding" },
  { label: "Offboarding", href: "/offboarding" },
  { label: "Assets", href: "/assets" },
  { label: "Accommodation", href: "/accommodation" },
  { label: "Reports", href: "/reports" },
  { label: "Audit Logs", href: "/audit", adminOnly: true },
];

export function DashboardSidebar({ role }: { role?: "ADMIN" | "HR" }) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col overflow-y-auto bg-slate-900 p-5 text-white">
      <h1 className="mb-10 text-xl font-bold">OSHO HIMALAYAS</h1>

      <nav className="flex flex-col gap-2">
        {navigation
          .filter((item) => !item.adminOnly || role === "ADMIN")
          .map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-4 py-3 text-sm transition hover:bg-slate-800 hover:text-white ${
                  active ? "bg-slate-800 text-white" : "text-slate-300"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
      </nav>
    </aside>
  );
}
