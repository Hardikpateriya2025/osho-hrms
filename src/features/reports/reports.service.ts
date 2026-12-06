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
] as const;

export type ReportType = (typeof reportTypes)[number];

export type Report = {
  title: string;
  columns: string[];
  rows: (string | number)[][];
};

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
