import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { ApiError, datePattern, monthPattern, monthRange, toUtcDate, todayIST } from "@/lib/api";

export const registerCellSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string().regex(datePattern),
  status: z.enum(["PRESENT", "ABSENT", "HALF_DAY"]).nullable(),
});

export const registerBulkSchema = z.object({
  date: z.string().regex(datePattern),
});

function assertNotFuture(date: string) {
  if (date > todayIST()) throw new ApiError("You cannot mark attendance for a future date.", 400);
}

/** Month register: every employee employed during the month with their status for each day. */
export async function getRegister(month: string) {
  if (!monthPattern.test(month)) throw new ApiError("Month must be YYYY-MM.", 400);
  const { start, end, daysInMonth } = monthRange(month);
  const lastDay = new Date(end.getTime() - 86400000);

  const employees = await prisma.employee.findMany({
    where: {
      dateOfJoining: { lte: lastDay },
      OR: [{ dateOfLeaving: null }, { dateOfLeaving: { gte: start } }],
    },
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      dateOfJoining: true,
      dateOfLeaving: true,
      department: { select: { name: true } },
      attendance: { where: { date: { gte: start, lt: end } }, select: { date: true, status: true } },
    },
    orderBy: { employeeCode: "asc" },
  });

  return {
    month,
    daysInMonth,
    today: todayIST(),
    employees: employees.map((e) => ({
      id: e.id,
      employeeCode: e.employeeCode,
      name: `${e.firstName} ${e.lastName}`,
      department: e.department.name,
      joined: e.dateOfJoining.toISOString().slice(0, 10),
      left: e.dateOfLeaving ? e.dateOfLeaving.toISOString().slice(0, 10) : null,
      days: Object.fromEntries(e.attendance.map((a) => [a.date.toISOString().slice(0, 10), a.status])),
    })),
  };
}

export async function setCell(input: z.infer<typeof registerCellSchema>) {
  assertNotFuture(input.date);
  const date = toUtcDate(input.date);
  const employee = await prisma.employee.findUnique({
    where: { id: input.employeeId },
    select: { dateOfJoining: true, dateOfLeaving: true },
  });
  if (!employee) throw new ApiError("Employee not found.", 404);
  if (date < employee.dateOfJoining || (employee.dateOfLeaving && date > employee.dateOfLeaving)) {
    throw new ApiError("Employee was not employed on that date.", 400);
  }

  if (input.status === null) {
    await prisma.attendance.deleteMany({ where: { employeeId: input.employeeId, date } });
    return { cleared: true };
  }
  await prisma.attendance.upsert({
    where: { employeeId_date: { employeeId: input.employeeId, date } },
    create: { employeeId: input.employeeId, date, status: input.status },
    update: { status: input.status },
  });
  return { cleared: false };
}

/** Marks every employee who has no entry for that day as PRESENT (teacher then marks the absentees). */
export async function markAllPresent(dateStr: string) {
  assertNotFuture(dateStr);
  const date = toUtcDate(dateStr);
  const employees = await prisma.employee.findMany({
    where: {
      status: "ACTIVE",
      dateOfJoining: { lte: date },
      OR: [{ dateOfLeaving: null }, { dateOfLeaving: { gte: date } }],
      attendance: { none: { date } },
    },
    select: { id: true },
  });
  if (employees.length === 0) return { marked: 0 };
  const result = await prisma.attendance.createMany({
    data: employees.map((e) => ({ employeeId: e.id, date, status: "PRESENT" as const })),
    skipDuplicates: true,
  });
  return { marked: result.count };
}
