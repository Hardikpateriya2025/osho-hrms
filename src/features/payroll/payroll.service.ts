import { prisma } from "@/lib/db/prisma";
import { ApiError, monthRange } from "@/lib/api";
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

export async function setSalary(employeeId: string, monthlySalary: number) {
  const salary = await prisma.salaryStructure.upsert({
    where: { employeeId },
    create: { employeeId, monthlySalary },
    update: { monthlySalary },
  });

  return { ...salary, monthlySalary: Number(salary.monthlySalary) };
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

  const [attendanceGroups, existing] = await Promise.all([
    prisma.attendance.groupBy({
      by: ["employeeId", "status"],
      where: { date: { gte: start, lt: end } },
      _count: { _all: true },
    }),
    prisma.payroll.findMany({ where: { month } }),
  ]);

  const counts = new Map<string, { absent: number; half: number; present: number }>();
  for (const g of attendanceGroups) {
    const c = counts.get(g.employeeId) ?? { absent: 0, half: 0, present: 0 };
    if (g.status === "ABSENT") c.absent = g._count._all;
    if (g.status === "HALF_DAY") c.half = g._count._all;
    if (g.status === "PRESENT") c.present = g._count._all;
    counts.set(g.employeeId, c);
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

    const c = counts.get(emp.id) ?? { absent: 0, half: 0, present: 0 };
    const bonus = prev ? Number(prev.bonus) : 0;
    const otherDeduction = prev ? Number(prev.otherDeduction) : 0;

    const calc = computePayroll({
      monthlySalary: Number(emp.salary!.monthlySalary),
      daysInMonth,
      eligibleDays,
      absentDays: c.absent,
      halfDays: c.half,
      bonus,
      otherDeduction,
    });

    const data = {
      daysInMonth,
      presentDays: c.present,
      halfDays: c.half,
      absentDays: c.absent,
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
