import { prisma } from "@/lib/db/prisma";
import { monthRange } from "@/lib/api";
import {
  computeHours,
  formatTime12,
  lunchLabel,
} from "@/features/schedule/schedule.calc";

export const reportTypes = [
  "headcount",
  "attendance",
  "leaves",
  "payroll",
  "accommodation",
  "schedule",
  "payroll-cost",
  "attendance-analysis",
  "attendance-trend",
  "leave-utilisation",
  "headcount-analytics",
] as const;

export type ReportType = (typeof reportTypes)[number];

export type Report = {
  title: string;
  columns: string[];
  rows: (string | number)[][];
  /** Optional bar chart drawn above the table. */
  chart?: { label: string; value: number }[];
  chartTitle?: string;
};

const GRACE_MINUTES = 10;
const IST_MS = 5.5 * 3600 * 1000;

function istMinutes(d: Date) {
  const t = new Date(d.getTime() + IST_MS);
  return t.getUTCHours() * 60 + t.getUTCMinutes();
}
function hhmm(v: string | null | undefined) {
  if (!v) return null;
  const [h, m] = v.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
}
function lastMonths(month: string, count: number) {
  const [y, m] = month.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (count - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}
const round1 = (n: number) => Math.round(n * 10) / 10;

const day = 86400000;
const fmt = (d: Date) => d.toISOString().slice(0, 10);
const name = (e: { firstName: string; lastName: string }) => `${e.firstName} ${e.lastName}`;

export async function buildReport(type: ReportType, month: string): Promise<Report> {
  const { start, end } = monthRange(month);

  switch (type) {
    case "headcount": {
      const departments = await prisma.department.findMany({
        orderBy: { name: "asc" },
        include: { employees: { select: { status: true } } },
      });
      return {
        title: "Headcount by Department",
        columns: ["Department", "Active", "Inactive", "Total"],
        rows: departments.map((d) => {
          const active = d.employees.filter((e) => e.status === "ACTIVE").length;
          return [d.name, active, d.employees.length - active, d.employees.length];
        }),
      };
    }

    case "attendance": {
      const [employees, groups] = await Promise.all([
        prisma.employee.findMany({
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
          },
          orderBy: { employeeCode: "asc" },
        }),
        prisma.attendance.groupBy({
          by: ["employeeId", "status"],
          where: { date: { gte: start, lt: end } },
          _count: { _all: true },
        }),
      ]);
      const map = new Map<string, Record<string, number>>();
      for (const g of groups) {
        const row = map.get(g.employeeId) ?? {};
        row[g.status] = g._count._all;
        map.set(g.employeeId, row);
      }
      return {
        title: `Attendance Summary — ${month}`,
        columns: ["Code", "Employee", "Department", "Present", "Half Day", "Absent"],
        rows: employees
          .filter((e) => map.has(e.id))
          .map((e) => {
            const c = map.get(e.id)!;
            return [
              e.employeeCode,
              name(e),
              e.department.name,
              c.PRESENT ?? 0,
              c.HALF_DAY ?? 0,
              c.ABSENT ?? 0,
            ];
          }),
      };
    }

    case "leaves": {
      const leaves = await prisma.leaveRequest.findMany({
        where: { startDate: { lt: end }, endDate: { gte: start } },
        include: {
          employee: {
            select: {
              employeeCode: true,
              firstName: true,
              lastName: true,
              department: { select: { name: true } },
            },
          },
        },
        orderBy: { startDate: "asc" },
      });
      return {
        title: `Leave Report — ${month}`,
        columns: ["Code", "Employee", "Department", "From", "To", "Days in Month", "Status", "Reason"],
        rows: leaves.map((l) => {
          const from = l.startDate > start ? l.startDate : start;
          const lastDay = new Date(end.getTime() - day);
          const to = l.endDate < lastDay ? l.endDate : lastDay;
          const days = Math.round((to.getTime() - from.getTime()) / day) + 1;
          return [
            l.employee.employeeCode,
            name(l.employee),
            l.employee.department.name,
            fmt(l.startDate),
            fmt(l.endDate),
            days,
            l.status,
            l.reason,
          ];
        }),
      };
    }

    case "payroll": {
      const payrolls = await prisma.payroll.findMany({
        where: { month },
        include: { employee: { select: { employeeCode: true, firstName: true, lastName: true } } },
        orderBy: { employee: { employeeCode: "asc" } },
      });
      return {
        title: `Payroll Summary — ${month}`,
        columns: ["Code", "Employee", "Holidays Taken", "Payable Days", "Gross", "Absence Deduction", "Bonus", "Other Deduction", "Net", "Status"],
        rows: payrolls.map((p) => [
          p.employee.employeeCode,
          name(p.employee),
          Number(p.holidaysTaken),
          Number(p.payableDays),
          Number(p.grossSalary),
          Number(p.absenceDeduction),
          Number(p.bonus),
          Number(p.otherDeduction),
          Number(p.netSalary),
          p.status,
        ]),
      };
    }

    case "schedule": {
      const [columns, employees] = await Promise.all([
        prisma.scheduleColumn.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        prisma.employee.findMany({
          where: { status: "ACTIVE" },
          orderBy: { employeeCode: "asc" },
          select: {
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
            salary: { select: { monthlySalary: true } },
            schedule: true,
          },
        }),
      ]);
      return {
        title: "Employee Schedule",
        columns: [
          "S No.",
          "Name",
          "Department",
          "Salary",
          "In Timing",
          "Out Timing",
          "Lunch Timing",
          "Lunch (Hours)",
          "Total Hours (In to Out)",
          "Final Working Hours (Lunch cut)",
          ...columns.map((c) => c.name),
        ],
        rows: employees.map((e, i) => {
          const sch = e.schedule;
          const lunch = sch?.lunchMinutes ?? 0;
          const hours = computeHours(sch?.inTime, sch?.outTime, lunch);
          const extra = (sch?.extra ?? {}) as Record<string, string>;
          return [
            i + 1,
            name(e),
            e.department.name,
            e.salary ? Number(e.salary.monthlySalary) : "",
            formatTime12(sch?.inTime),
            formatTime12(sch?.outTime),
            lunchLabel(lunch),
            lunch / 60,
            hours.total === null ? "Timing not given" : hours.total,
            hours.final === null ? "Timing not given" : hours.final,
            ...columns.map((c) => extra[c.id] ?? ""),
          ];
        }),
      };
    }

    case "payroll-cost": {
      const payrolls = await prisma.payroll.findMany({
        where: { month },
        select: {
          netSalary: true,
          grossSalary: true,
          employee: { select: { location: true, department: { select: { name: true } } } },
        },
      });
      const byDept = new Map<string, { n: number; gross: number; net: number }>();
      const byLoc = new Map<string, { n: number; gross: number; net: number }>();
      for (const p of payrolls) {
        for (const [map, key] of [
          [byDept, p.employee.department.name],
          [byLoc, p.employee.location || "Not set"],
        ] as const) {
          const cur = map.get(key) ?? { n: 0, gross: 0, net: 0 };
          cur.n++;
          cur.gross += Number(p.grossSalary);
          cur.net += Number(p.netSalary);
          map.set(key, cur);
        }
      }
      const rows: (string | number)[][] = [];
      for (const [k, v] of [...byDept].sort()) rows.push(["Department", k, v.n, v.gross, v.net]);
      for (const [k, v] of [...byLoc].sort()) rows.push(["Location", k, v.n, v.gross, v.net]);
      const total = [...byDept.values()].reduce((a, v) => ({ n: a.n + v.n, gross: a.gross + v.gross, net: a.net + v.net }), { n: 0, gross: 0, net: 0 });
      rows.push(["Total", "All", total.n, total.gross, total.net]);
      return {
        title: `Payroll Cost by Department and Location - ${month}`,
        columns: ["Group By", "Name", "Employees", "Gross Cost", "Net Payable"],
        rows,
        chartTitle: "Net payable by department",
        chart: [...byDept].sort().map(([label, v]) => ({ label, value: v.net })),
      };
    }

    case "attendance-analysis": {
      const [employees, records] = await Promise.all([
        prisma.employee.findMany({
          where: { status: "ACTIVE" },
          orderBy: { employeeCode: "asc" },
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
            schedule: { select: { inTime: true, outTime: true } },
          },
        }),
        prisma.attendance.findMany({
          where: { date: { gte: start, lt: end } },
          select: { employeeId: true, status: true, checkIn: true, checkOut: true },
        }),
      ]);
      const byEmp = new Map<string, typeof records>();
      for (const r of records) byEmp.set(r.employeeId, [...(byEmp.get(r.employeeId) ?? []), r]);

      const rows: (string | number)[][] = [];
      for (const e of employees) {
        const list = byEmp.get(e.id) ?? [];
        if (list.length === 0) continue;
        const sIn = hhmm(e.schedule?.inTime);
        const sOut = hhmm(e.schedule?.outTime);
        let late = 0;
        let early = 0;
        let overtime = 0;
        let absent = 0;
        for (const r of list) {
          if (r.status === "ABSENT") absent++;
          if (r.status === "ABSENT") continue;
          if (r.checkIn && sIn !== null && istMinutes(r.checkIn) > sIn + GRACE_MINUTES) late++;
          if (r.checkOut && sOut !== null) {
            const out = istMinutes(r.checkOut);
            if (out < sOut - GRACE_MINUTES) early++;
            if (out > sOut + GRACE_MINUTES) overtime += out - sOut;
          }
        }
        rows.push([
          e.employeeCode,
          name(e),
          e.department.name,
          list.length,
          absent,
          late,
          early,
          round1(overtime / 60),
        ]);
      }
      return {
        title: `Attendance Analysis - ${month} (late = more than ${GRACE_MINUTES} min after scheduled In time)`,
        columns: ["Code", "Employee", "Department", "Days Marked", "Absent", "Late Arrivals", "Early Leaves", "Overtime (hrs)"],
        rows,
        chartTitle: "Late arrivals by employee",
        chart: rows.filter((r) => Number(r[5]) > 0).map((r) => ({ label: String(r[1]), value: Number(r[5]) })),
      };
    }

    case "attendance-trend": {
      const months = lastMonths(month, 6);
      const first = monthRange(months[0]).start;
      const [records, activeCount] = await Promise.all([
        prisma.attendance.findMany({
          where: { date: { gte: first, lt: end } },
          select: { date: true, status: true, checkIn: true, checkOut: true, employee: { select: { schedule: { select: { inTime: true, outTime: true } } } } },
        }),
        prisma.employee.count({ where: { status: "ACTIVE" } }),
      ]);
      const agg = new Map(months.map((m) => [m, { present: 0, half: 0, absent: 0, late: 0, ot: 0 }]));
      for (const r of records) {
        const a = agg.get(fmt(r.date).slice(0, 7));
        if (!a) continue;
        if (r.status === "PRESENT") a.present++;
        else if (r.status === "HALF_DAY") a.half++;
        else a.absent++;
        if (r.status === "ABSENT") continue;
        const sIn = hhmm(r.employee.schedule?.inTime);
        const sOut = hhmm(r.employee.schedule?.outTime);
        if (r.checkIn && sIn !== null && istMinutes(r.checkIn) > sIn + GRACE_MINUTES) a.late++;
        if (r.checkOut && sOut !== null && istMinutes(r.checkOut) > sOut + GRACE_MINUTES) a.ot += istMinutes(r.checkOut) - sOut;
      }
      const rows = months.map((m) => {
        const a = agg.get(m)!;
        const marked = a.present + a.half + a.absent;
        return [m, marked, a.present, a.half, a.absent, marked ? `${round1((a.absent / marked) * 100)}%` : "-", a.late, round1(a.ot / 60)];
      });
      return {
        title: `Attendance Trend - last 6 months (${activeCount} active employees)`,
        columns: ["Month", "Days Marked", "Present", "Half Day", "Absent", "Absenteeism", "Late Arrivals", "Overtime (hrs)"],
        rows,
        chartTitle: "Absent days per month",
        chart: months.map((m) => ({ label: m, value: agg.get(m)!.absent })),
      };
    }

    case "leave-utilisation": {
      const [departments, leaves] = await Promise.all([
        prisma.department.findMany({ orderBy: { name: "asc" }, include: { employees: { where: { status: "ACTIVE" }, select: { id: true } } } }),
        prisma.leaveRequest.findMany({
          where: { status: "APPROVED", startDate: { lt: end }, endDate: { gte: start } },
          select: { startDate: true, endDate: true, employee: { select: { departmentId: true } } },
        }),
      ]);
      const lastDay = new Date(end.getTime() - day);
      const days = new Map<string, number>();
      for (const l of leaves) {
        const from = l.startDate > start ? l.startDate : start;
        const to = l.endDate < lastDay ? l.endDate : lastDay;
        const n = Math.round((to.getTime() - from.getTime()) / day) + 1;
        days.set(l.employee.departmentId, (days.get(l.employee.departmentId) ?? 0) + n);
      }
      const rows = departments.map((d) => {
        const used = days.get(d.id) ?? 0;
        return [d.name, d.employees.length, used, d.employees.length ? round1(used / d.employees.length) : 0];
      });
      return {
        title: `Leave Utilisation by Department - ${month} (approved leave days)`,
        columns: ["Department", "Active Employees", "Leave Days Used", "Avg Days per Employee"],
        rows,
        chartTitle: "Leave days used",
        chart: rows.map((r) => ({ label: String(r[0]), value: Number(r[2]) })),
      };
    }

    case "headcount-analytics": {
      const months = lastMonths(month, 6);
      const employees = await prisma.employee.findMany({
        select: { status: true, location: true, designation: true, dateOfJoining: true, dateOfLeaving: true },
      });
      const active = employees.filter((e) => e.status === "ACTIVE");
      const count = (key: (e: (typeof active)[number]) => string) => {
        const m = new Map<string, number>();
        for (const e of active) m.set(key(e), (m.get(key(e)) ?? 0) + 1);
        return [...m].sort();
      };
      const rows: (string | number)[][] = [["Total active", "All", active.length]];
      for (const [k, v] of count((e) => e.location || "Not set")) rows.push(["Location", k, v]);
      for (const [k, v] of count((e) => e.designation)) rows.push(["Designation", k, v]);
      for (const m of months) {
        const mEnd = monthRange(m).end;
        const mStart = monthRange(m).start;
        const joined = employees.filter((e) => e.dateOfJoining >= mStart && e.dateOfJoining < mEnd).length;
        const left = employees.filter((e) => e.dateOfLeaving && e.dateOfLeaving >= mStart && e.dateOfLeaving < mEnd).length;
        const headcount = employees.filter((e) => e.dateOfJoining < mEnd && (!e.dateOfLeaving || e.dateOfLeaving >= mEnd)).length;
        rows.push([`Month ${m}`, `Joined ${joined} / Left ${left}`, headcount]);
      }
      return {
        title: "Headcount Analytics",
        columns: ["Group", "Name", "Employees"],
        rows,
        chartTitle: "Headcount at end of month",
        chart: rows.filter((r) => String(r[0]).startsWith("Month ")).map((r) => ({ label: String(r[0]).slice(6), value: Number(r[2]) })),
      };
    }

    case "accommodation": {
      const rooms = await prisma.room.findMany({
        orderBy: [{ building: "asc" }, { name: "asc" }],
        include: {
          beds: {
            where: { isActive: true },
            include: {
              allocations: {
                where: { endDate: null },
                include: { employee: { select: { employeeCode: true, firstName: true, lastName: true } } },
              },
            },
          },
        },
      });
      return {
        title: "Accommodation Occupancy",
        columns: ["Room", "Building", "Floor", "Beds", "Occupied", "Vacant", "Occupants"],
        rows: rooms.map((r) => {
          const occupied = r.beds.filter((b) => b.allocations.length > 0);
          return [
            r.name,
            r.building ?? "",
            r.floor ?? "",
            r.beds.length,
            occupied.length,
            r.beds.length - occupied.length,
            occupied.map((b) => `${b.allocations[0].employee.employeeCode} (${b.label})`).join("; "),
          ];
        }),
      };
    }
  }
}

function csvCell(value: string | number) {
  let text = String(value);
  // Neutralise spreadsheet formula injection.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function reportToCsv(report: Report) {
  return [report.columns, ...report.rows]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}
