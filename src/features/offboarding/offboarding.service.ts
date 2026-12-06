import { prisma } from "@/lib/db/prisma";
import { ApiError, toUtcDate } from "@/lib/api";
import { computePartialMonthPay } from "@/features/payroll/payroll.service";
import { computeSettlement } from "./offboarding.calc";
import type { z } from "zod";
import type { startOffboardingSchema, updateOffboardingSchema } from "./offboarding.schema";

const fmt = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

type Row = NonNullable<Awaited<ReturnType<typeof loadRow>>>;

function loadRow(id: string) {
  return prisma.offboarding.findUnique({
    where: { id },
    include: {
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          designation: true,
          department: { select: { name: true } },
          assetAssignments: {
            where: { returnedOn: null },
            include: { asset: { select: { assetType: true, name: true, identifier: true } } },
          },
        },
      },
    },
  });
}

/** Works out the numbers for a row (live preview while IN_PROGRESS, stored values once SETTLED). */
async function present(row: Row) {
  const base = {
    id: row.id,
    status: row.status,
    employee: {
      id: row.employee.id,
      employeeCode: row.employee.employeeCode,
      name: `${row.employee.firstName} ${row.employee.lastName}`,
      department: row.employee.department.name,
    },
    resignationDate: fmt(row.resignationDate),
    lastWorkingDay: fmt(row.lastWorkingDay),
    noticePeriodDays: row.noticePeriodDays,
    noticeServedDays: row.noticeServedDays,
    reason: row.reason,
    unusedLeaveDays: Number(row.unusedLeaveDays),
    otherAdditions: Number(row.otherAdditions),
    otherDeductions: Number(row.otherDeductions),
    remarks: row.remarks,
    settledAt: row.settledAt,
    pendingAssets: row.employee.assetAssignments.map((a) => ({
      id: a.id,
      label: `${a.asset.assetType} - ${a.asset.name}${a.asset.identifier ? ` (${a.asset.identifier})` : ""}`,
    })),
  };

  if (row.status === "SETTLED") {
    return {
      ...base,
      pendingSalary: Number(row.pendingSalary),
      leaveEncashment: Number(row.leaveEncashment),
      noticeRecovery: Number(row.noticeRecovery),
      netSettlement: Number(row.netSettlement),
      perDay: null as number | null,
    };
  }

  const pay = await pendingSalaryFor(row);
  const calc = computeSettlement({
    pendingSalary: pay.pending,
    perDay: pay.perDay,
    unusedLeaveDays: Number(row.unusedLeaveDays),
    noticePeriodDays: row.noticePeriodDays,
    noticeServedDays: row.noticeServedDays,
    otherAdditions: Number(row.otherAdditions),
    otherDeductions: Number(row.otherDeductions),
  });
  return { ...base, ...calc, perDay: Math.round(pay.perDay * 100) / 100 };
}

/** Salary still owed for the last month: 0 if that month's payroll is already finalised / paid. */
async function pendingSalaryFor(row: Row) {
  const month = row.lastWorkingDay.toISOString().slice(0, 7);
  const [partial, payroll] = await Promise.all([
    computePartialMonthPay(row.employeeId, row.lastWorkingDay),
    prisma.payroll.findUnique({
      where: { employeeId_month: { employeeId: row.employeeId, month } },
      select: { status: true },
    }),
  ]);
  const alreadyPaid = payroll && payroll.status !== "DRAFT";
  return { pending: alreadyPaid ? 0 : partial.net, perDay: partial.perDay };
}

export async function listOffboarding() {
  const rows = await prisma.offboarding.findMany({
    orderBy: [{ status: "asc" }, { lastWorkingDay: "asc" }],
    select: { id: true },
  });
  const full = await Promise.all(rows.map((r) => loadRow(r.id)));
  return Promise.all(full.filter((r): r is Row => !!r).map(present));
}

export async function getOffboarding(id: string) {
  const row = await loadRow(id);
  if (!row) throw new ApiError("Offboarding record not found.", 404);
  return present(row);
}

export async function startOffboarding(input: z.infer<typeof startOffboardingSchema>) {
  const employee = await prisma.employee.findUnique({
    where: { id: input.employeeId },
    select: { status: true, dateOfJoining: true, offboarding: { select: { id: true } } },
  });
  if (!employee) throw new ApiError("Employee not found.", 404);
  if (employee.status !== "ACTIVE") throw new ApiError("Employee is already inactive.", 409);
  if (employee.offboarding) throw new ApiError("Offboarding already started for this employee.", 409);
  const lwd = toUtcDate(input.lastWorkingDay);
  if (lwd < employee.dateOfJoining) throw new ApiError("Last working day is before joining date.", 400);

  const created = await prisma.offboarding.create({
    data: {
      employeeId: input.employeeId,
      resignationDate: input.resignationDate ? toUtcDate(input.resignationDate) : null,
      lastWorkingDay: lwd,
      noticePeriodDays: input.noticePeriodDays,
      noticeServedDays: input.noticeServedDays,
      reason: input.reason || null,
    },
  });
  return getOffboarding(created.id);
}

export async function updateOffboarding(id: string, input: z.infer<typeof updateOffboardingSchema>) {
  const row = await loadRow(id);
  if (!row) throw new ApiError("Offboarding record not found.", 404);
  if (row.status === "SETTLED") throw new ApiError("Already settled - cannot be edited.", 409);

  await prisma.offboarding.update({
    where: { id },
    data: {
      resignationDate:
        input.resignationDate === undefined ? undefined : input.resignationDate ? toUtcDate(input.resignationDate) : null,
      lastWorkingDay: input.lastWorkingDay ? toUtcDate(input.lastWorkingDay) : undefined,
      noticePeriodDays: input.noticePeriodDays,
      noticeServedDays: input.noticeServedDays,
      reason: input.reason === undefined ? undefined : input.reason || null,
      unusedLeaveDays: input.unusedLeaveDays,
      otherAdditions: input.otherAdditions,
      otherDeductions: input.otherDeductions,
      remarks: input.remarks === undefined ? undefined : input.remarks || null,
    },
  });

  if (input.action === "SETTLE") return settle(id);
  return getOffboarding(id);
}

async function settle(id: string) {
  const row = await loadRow(id);
  if (!row) throw new ApiError("Offboarding record not found.", 404);
  if (row.employee.assetAssignments.length > 0) {
    throw new ApiError(
      `Return all assets first (${row.employee.assetAssignments.length} still pending).`,
      409
    );
  }

  const pay = await pendingSalaryFor(row);
  const calc = computeSettlement({
    pendingSalary: pay.pending,
    perDay: pay.perDay,
    unusedLeaveDays: Number(row.unusedLeaveDays),
    noticePeriodDays: row.noticePeriodDays,
    noticeServedDays: row.noticeServedDays,
    otherAdditions: Number(row.otherAdditions),
    otherDeductions: Number(row.otherDeductions),
  });

  await prisma.$transaction([
    prisma.offboarding.update({
      where: { id },
      data: { ...calc, status: "SETTLED", settledAt: new Date() },
    }),
    prisma.employee.update({
      where: { id: row.employeeId },
      data: { status: "INACTIVE", dateOfLeaving: row.lastWorkingDay },
    }),
    prisma.employmentHistory.create({
      data: {
        employeeId: row.employeeId,
        effectiveDate: row.lastWorkingDay,
        department: row.employee.department.name,
        designation: row.employee.designation,
        note: `Exit completed. Final settlement Rs ${calc.netSettlement}`,
      },
    }),
  ]);
  return getOffboarding(id);
}

export async function cancelOffboarding(id: string) {
  const row = await prisma.offboarding.findUnique({ where: { id } });
  if (!row) throw new ApiError("Offboarding record not found.", 404);
  if (row.status === "SETTLED") throw new ApiError("Settled exits cannot be cancelled.", 409);
  await prisma.offboarding.delete({ where: { id } });
  return row;
}
