import { prisma } from "@/lib/db/prisma";
import { ApiError, monthRange, todayIST, toUtcDate } from "@/lib/api";
import { computePayroll } from "./payroll.calc";
import type { UpdatePayrollInput } from "./payroll.schema";

const employeeSelect = {
  id: true,
  employeeCode: true,
  firstName: true,
  lastName: true,
  department: { select: { name: true } },
} as const;

function serialize<T extends Record<string, unknown>>(row: T) {
  return {
    ...row,
    payableDays: Number(row.payableDays),
    holidaysTaken: Number(row.holidaysTaken),
    grossSalary: Number(row.grossSalary),
    absenceDeduction: Number(row.absenceDeduction),
    bonus: Number(row.bonus),
    otherDeduction: Number(row.otherDeduction),
    netSalary: Number(row.netSalary),
  };
}

export async function getPayroll(month: string) {
  const rows = await prisma.payroll.findMany({
    where: { month },
    include: { employee: { select: employeeSelect } },
    orderBy: { employee: { employeeCode: "asc" } },
  });

  return rows.map((row) => serialize(row));
}

export async function getSalaries() {
  const employees = await prisma.employee.findMany({
    where: { status: "ACTIVE" },
    select: { ...employeeSelect, salary: { select: { monthlySalary: true } } },
    orderBy: { employeeCode: "asc" },
  });

  return employees.map((e) => ({
    id: e.id,
    employeeCode: e.employeeCode,
    firstName: e.firstName,
    lastName: e.lastName,
    department: e.department,
    monthlySalary: e.salary ? Number(e.salary.monthlySalary) : null,
  }));
}

export async function setSalary(
  employeeId: string,
  monthlySalary: number,
  effectiveFrom?: string,
  note?: string
) {
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { dateOfJoining: true },
  });
  if (!employee) throw new ApiError("Employee not found.", 404);

  const existing = await prisma.salaryStructure.findUnique({ where: { employeeId } });
  const today = todayIST();
  const effective = effectiveFrom ?? today;

  // Re-saving the same amount without a new date changes nothing.
  if (existing && Number(existing.monthlySalary) === monthlySalary && !effectiveFrom) {
    return { ...existing, monthlySalary };
  }

  const historyCount = await prisma.salaryHistory.count({ where: { employeeId } });

  return prisma.$transaction(async (tx) => {
    // Keep the earlier salary in history so past months still use it.
    if (existing && historyCount === 0) {
      await tx.salaryHistory.create({
        data: {
          employeeId,
          monthlySalary: existing.monthlySalary,
          effectiveFrom: employee.dateOfJoining,
          note: "Initial salary",
        },
      });
    }

    await tx.salaryHistory.create({
      data: {
        employeeId,
        monthlySalary,
        effectiveFrom: toUtcDate(effective),
        note: note || (existing ? "Salary revised" : "Initial salary"),
      },
    });

    // The current salary is the latest change that has already taken effect.
    const latest = await tx.salaryHistory.findFirst({
      where: { employeeId, effectiveFrom: { lte: toUtcDate(today) } },
      orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
    });
    const current = latest ? latest.monthlySalary : monthlySalary;

    const salary = await tx.salaryStructure.upsert({
      where: { employeeId },
      create: { employeeId, monthlySalary: current },
      update: { monthlySalary: current },
    });

    return { ...salary, monthlySalary: Number(salary.monthlySalary) };
  });
}

/** Salary that applied on a given date (from history), falling back to the current salary. */
export async function getSalaryOn(employeeId: string, date: Date) {
  const entry = await prisma.salaryHistory.findFirst({
    where: { employeeId, effectiveFrom: { lte: date } },
    orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
  });
  if (entry) return Number(entry.monthlySalary);

  const current = await prisma.salaryStructure.findUnique({ where: { employeeId } });
  return current ? Number(current.monthlySalary) : null;
}

/** Creates / refreshes DRAFT payroll rows for a month. FINALIZED and PAID rows are never touched. */
export async function generatePayroll(month: string) {
  const { start, end, daysInMonth } = monthRange(month);
  const lastDay = new Date(end.getTime() - 86400000);

  const employees = await prisma.employee.findMany({
    where: {
      salary: { isNot: null },
      dateOfJoining: { lte: lastDay },
      OR: [{ dateOfLeaving: null }, { dateOfLeaving: { gte: start } }],
    },
    select: {
      id: true,
      dateOfJoining: true,
      dateOfLeaving: true,
      salary: { select: { monthlySalary: true } },
    },
  });

  const historyRows = await prisma.salaryHistory.findMany({
    where: { employeeId: { in: employees.map((e) => e.id) }, effectiveFrom: { lte: lastDay } },
    orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
  });
  const salaryByEmployee = new Map<string, number>();
  for (const row of historyRows) {
    if (!salaryByEmployee.has(row.employeeId)) {
      salaryByEmployee.set(row.employeeId, Number(row.monthlySalary));
    }
  }

  const [attendanceRows, leaves, existing] = await Promise.all([
    prisma.attendance.findMany({
      where: { date: { gte: start, lt: end } },
      select: { employeeId: true, date: true, status: true },
    }),
    prisma.leaveRequest.findMany({
      where: { status: "APPROVED", startDate: { lt: end }, endDate: { gte: start } },
      select: { employeeId: true, startDate: true, endDate: true },
    }),
    prisma.payroll.findMany({ where: { month } }),
  ]);

  const attendanceByEmployee = new Map<
    string,
    Map<string, "PRESENT" | "ABSENT" | "HALF_DAY">
  >();
  for (const row of attendanceRows) {
    const days = attendanceByEmployee.get(row.employeeId) ?? new Map();
    days.set(row.date.toISOString().slice(0, 10), row.status);
    attendanceByEmployee.set(row.employeeId, days);
  }

  const leaveDaysByEmployee = new Map<string, Set<string>>();
  for (const leave of leaves) {
    const days = leaveDaysByEmployee.get(leave.employeeId) ?? new Set<string>();
    const from = leave.startDate > start ? leave.startDate : start;
    const to = leave.endDate < lastDay ? leave.endDate : lastDay;
    for (let t = from.getTime(); t <= to.getTime(); t += 86400000) {
      days.add(new Date(t).toISOString().slice(0, 10));
    }
    leaveDaysByEmployee.set(leave.employeeId, days);
  }

  const existingByEmployee = new Map(existing.map((p) => [p.employeeId, p]));
  let created = 0;
  let updated = 0;
  let skipped = 0;
  const ops = [];

  for (const emp of employees) {
    const prev = existingByEmployee.get(emp.id);
    if (prev && prev.status !== "DRAFT") {
      skipped++;
      continue;
    }

    const from = emp.dateOfJoining > start ? emp.dateOfJoining : start;
    const to =
      emp.dateOfLeaving && emp.dateOfLeaving < lastDay ? emp.dateOfLeaving : lastDay;
    const eligibleDays = Math.max(
      0,
      Math.round((to.getTime() - from.getTime()) / 86400000) + 1
    );

    const marked = attendanceByEmployee.get(emp.id) ?? new Map();
    const leaveDays = leaveDaysByEmployee.get(emp.id) ?? new Set<string>();
    const fromKey = from.toISOString().slice(0, 10);
    const toKey = to.toISOString().slice(0, 10);

    let present = 0;
    let half = 0;
    let absent = 0;
    for (const status of marked.values()) {
      if (status === "PRESENT") present++;
      else if (status === "HALF_DAY") half++;
      else absent++;
    }

    // Holidays taken: absent = 1, half day = 0.5, and approved-leave days
    // that attendance does not already cover = 1. Only days while employed.
    let holidaysTaken = 0;
    for (const [day, status] of marked) {
      if (day < fromKey || day > toKey) continue;
      if (status === "ABSENT") holidaysTaken += 1;
      else if (status === "HALF_DAY") holidaysTaken += 0.5;
    }
    for (const day of leaveDays) {
      if (day < fromKey || day > toKey) continue;
      if (!marked.has(day)) holidaysTaken += 1;
    }

    const bonus = prev ? Number(prev.bonus) : 0;
    const otherDeduction = prev ? Number(prev.otherDeduction) : 0;

    const calc = computePayroll({
      monthlySalary: salaryByEmployee.get(emp.id) ?? Number(emp.salary!.monthlySalary),
      daysInMonth,
      eligibleDays,
      holidaysTaken,
      bonus,
      otherDeduction,
    });

    const data = {
      daysInMonth,
      presentDays: present,
      halfDays: half,
      absentDays: absent,
      holidaysTaken,
      payableDays: calc.payableDays,
      grossSalary: calc.grossSalary,
      absenceDeduction: calc.absenceDeduction,
      netSalary: calc.netSalary,
    };

    if (prev) {
      updated++;
      ops.push(prisma.payroll.update({ where: { id: prev.id }, data }));
    } else {
      created++;
      ops.push(
        prisma.payroll.create({
          data: { ...data, employeeId: emp.id, month },
        })
      );
    }
  }

  await prisma.$transaction(ops);

  return { created, updated, skipped, totalEligible: employees.length };
}

export async function updatePayroll(id: string, input: UpdatePayrollInput) {
  const payroll = await prisma.payroll.findUnique({ where: { id } });
  if (!payroll) throw new ApiError("Payroll record not found.", 404);

  const editingAmounts = input.bonus !== undefined || input.otherDeduction !== undefined;

  if (payroll.status !== "DRAFT" && (editingAmounts || input.remarks !== undefined)) {
    throw new ApiError("Only DRAFT payroll can be edited.", 409);
  }

  if (input.status) {
    const order = { DRAFT: 0, FINALIZED: 1, PAID: 2 } as const;
    const from = order[payroll.status];
    const to = order[input.status];
    if (to !== from + 1 && to !== from) {
      throw new ApiError(
        `Cannot move payroll from ${payroll.status} to ${input.status}.`,
        409
      );
    }
  }

  const bonus = input.bonus ?? Number(payroll.bonus);
  const otherDeduction = input.otherDeduction ?? Number(payroll.otherDeduction);
  const net = Math.max(
    0,
    Math.round(
      (Number(payroll.grossSalary) - Number(payroll.absenceDeduction) + bonus - otherDeduction) * 100
    ) / 100
  );

  const updated = await prisma.payroll.update({
    where: { id },
    data: {
      bonus,
      otherDeduction,
      netSalary: net,
      remarks: input.remarks !== undefined ? input.remarks || null : undefined,
      status: input.status,
      finalizedAt:
        input.status === "FINALIZED" ? new Date() : undefined,
      paidAt: input.status === "PAID" ? new Date() : undefined,
    },
    include: { employee: { select: employeeSelect } },
  });

  return serialize(updated);
}

/**
 * Pay for one employee for the part of `month` up to `lastDay` (used for final settlement).
 * Same rules as monthly payroll: 4 free holidays, then one day's pay each.
 */
export async function computePartialMonthPay(employeeId: string, lastDay: Date) {
  const month = lastDay.toISOString().slice(0, 7);
  const { start, end, daysInMonth } = monthRange(month);

  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { dateOfJoining: true },
  });
  if (!employee) throw new ApiError("Employee not found.", 404);

  const monthlySalary = await getSalaryOn(employeeId, lastDay);
  if (monthlySalary === null) return { monthlySalary: 0, perDay: 0, daysInMonth, net: 0, holidaysTaken: 0, payableDays: 0 };

  const from = employee.dateOfJoining > start ? employee.dateOfJoining : start;
  const eligibleDays = Math.max(0, Math.round((lastDay.getTime() - from.getTime()) / 86400000) + 1);
  const fromKey = from.toISOString().slice(0, 10);
  const toKey = lastDay.toISOString().slice(0, 10);

  const [attendance, leaves] = await Promise.all([
    prisma.attendance.findMany({
      where: { employeeId, date: { gte: start, lt: end } },
      select: { date: true, status: true },
    }),
    prisma.leaveRequest.findMany({
      where: { employeeId, status: "APPROVED", startDate: { lt: end }, endDate: { gte: start } },
      select: { startDate: true, endDate: true },
    }),
  ]);

  const marked = new Map(attendance.map((a) => [a.date.toISOString().slice(0, 10), a.status]));
  let holidaysTaken = 0;
  for (const [day, status] of marked) {
    if (day < fromKey || day > toKey) continue;
    if (status === "ABSENT") holidaysTaken += 1;
    else if (status === "HALF_DAY") holidaysTaken += 0.5;
  }
  const leaveDays = new Set<string>();
  for (const l of leaves) {
    for (let t = Math.max(l.startDate.getTime(), start.getTime()); t <= Math.min(l.endDate.getTime(), lastDay.getTime()); t += 86400000) {
      leaveDays.add(new Date(t).toISOString().slice(0, 10));
    }
  }
  for (const day of leaveDays) {
    if (day >= fromKey && day <= toKey && !marked.has(day)) holidaysTaken += 1;
  }

  const calc = computePayroll({ monthlySalary, daysInMonth, eligibleDays, holidaysTaken });
  return {
    monthlySalary,
    perDay: monthlySalary / daysInMonth,
    daysInMonth,
    net: calc.netSalary,
    holidaysTaken,
    payableDays: calc.payableDays,
  };
}
