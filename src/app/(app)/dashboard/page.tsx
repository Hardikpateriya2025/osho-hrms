import { connection } from "next/server";
import { Suspense } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { pendingReturnCount } from "@/features/assets/asset.service";
import { currentMonth, todayIST, toUtcDate } from "@/lib/api";

async function DashboardContent() {
  await connection();
  const session = await auth();
  const today = todayIST();
  const month = currentMonth();

  const [
    employees,
    departments,
    presentToday,
    pendingLeaves,
    bedsTotal,
    bedsOccupied,
    payrollDraft,
    payrollFinal,
    assetsPending,
    exitsOpen,
    recent,
  ] = await Promise.all([
    prisma.employee.count({ where: { status: "ACTIVE" } }),
    prisma.department.count({ where: { isActive: true } }),
    prisma.attendance.count({ where: { date: toUtcDate(today), status: "PRESENT" } }),
    prisma.leaveRequest.count({ where: { status: "PENDING" } }),
    prisma.bed.count({ where: { isActive: true, room: { isActive: true } } }),
    prisma.bedAllocation.count({ where: { endDate: null } }),
    prisma.payroll.count({ where: { month, status: "DRAFT" } }),
    prisma.payroll.count({ where: { month, status: { in: ["FINALIZED", "PAID"] } } }),
    pendingReturnCount(),
    prisma.offboarding.count({ where: { status: "IN_PROGRESS" } }),
    session?.user?.role === "ADMIN"
      ? prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 6 })
      : Promise.resolve([]),
  ]);

  const stats = [
    { label: "Active Employees", value: employees },
    { label: "Departments", value: departments },
    { label: "Present Today", value: presentToday },
    { label: "Pending Leaves", value: pendingLeaves },
    { label: "Beds Occupied", value: `${bedsOccupied} / ${bedsTotal}` },
    { label: `Payroll ${month} (draft)`, value: payrollDraft },
    { label: `Payroll ${month} (finalized/paid)`, value: payrollFinal },
    { label: "Assets Pending Return", value: assetsPending },
    { label: "Exits In Progress", value: exitsOpen },
  ];

  return (
    <main className="p-8">
      <header className="mb-8">
        <h2 className="text-2xl font-bold text-slate-900">Dashboard</h2>
        <p className="mt-1 text-sm text-slate-500">
          Welcome back, {session?.user?.name}
        </p>
      </header>

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className="mt-3 text-3xl font-bold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </section>

      {recent.length > 0 && (
        <section className="mt-8 rounded-xl bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900">Recent Activity</h3>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {recent.map((log) => (
              <li key={log.id} className="flex justify-between gap-4 py-2">
                <span className="text-slate-700">
                  <span className="font-medium">{log.adminName}</span> — {log.summary}
                </span>
                <span className="shrink-0 text-xs text-slate-400">
                  {log.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="p-8">Loading dashboard...</div>}>
      <DashboardContent />
    </Suspense>
  );
}
