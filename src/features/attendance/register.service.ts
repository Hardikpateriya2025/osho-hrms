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

/** Minutes after the scheduled In time that still count as on time. */
export const LATE_GRACE_MINUTES = 10;
const IST_MS = 5.5 * 3600 * 1000;

export const registerArrivalSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string().regex(datePattern),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:MM").nullable(),
});

function hhmmToMinutes(v: string | null | undefined) {
  if (!v) return null;
  const [h, m] = v.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
}

/** Minutes late (0 if on time or within grace; null if no schedule or no arrival time). */
export function minutesLate(checkIn: Date | null, scheduledIn: string | null | undefined) {
  const sched = hhmmToMinutes(scheduledIn);
  if (!checkIn || sched === null) return null;
  const t = new Date(checkIn.getTime() + IST_MS);
  const arrived = t.getUTCHours() * 60 + t.getUTCMinutes();
  const diff = arrived - sched;
  return diff > LATE_GRACE_MINUTES ? diff : 0;
}

function istTime(d: Date) {
  return new Date(d.getTime() + IST_MS).toISOString().slice(11, 16);
}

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
      schedule: { select: { inTime: true } },
      attendance: { where: { date: { gte: start, lt: end } }, select: { date: true, status: true, checkIn: true } },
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
      scheduledIn: e.schedule?.inTime ?? null,
      days: Object.fromEntries(e.attendance.map((a) => [a.date.toISOString().slice(0, 10), a.status])),
      arrivals: Object.fromEntries(
        e.attendance
          .filter((a) => a.checkIn && a.status !== "ABSENT")
          .map((a) => [
            a.date.toISOString().slice(0, 10),
            { time: istTime(a.checkIn!), late: minutesLate(a.checkIn, e.schedule?.inTime) },
          ])
      ),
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
    update: input.status === "ABSENT" ? { status: input.status, checkIn: null, checkOut: null } : { status: input.status },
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

/** Records (or clears) when an employee arrived. Marks them present if they were unmarked or absent. */
export async function setArrival(input: z.infer<typeof registerArrivalSchema>) {
  assertNotFuture(input.date);
  const date = toUtcDate(input.date);
  const employee = await prisma.employee.findUnique({
    where: { id: input.employeeId },
    select: { dateOfJoining: true, dateOfLeaving: true, schedule: { select: { inTime: true } } },
  });
  if (!employee) throw new ApiError("Employee not found.", 404);
  if (date < employee.dateOfJoining || (employee.dateOfLeaving && date > employee.dateOfLeaving)) {
    throw new ApiError("Employee was not employed on that date.", 400);
  }

  const checkIn = input.time ? new Date(`${input.date}T${input.time}:00+05:30`) : null;
  const existing = await prisma.attendance.findUnique({
    where: { employeeId_date: { employeeId: input.employeeId, date } },
  });

  if (!checkIn) {
    if (existing) await prisma.attendance.update({ where: { id: existing.id }, data: { checkIn: null } });
    return { late: null as number | null, time: null as string | null };
  }

  await prisma.attendance.upsert({
    where: { employeeId_date: { employeeId: input.employeeId, date } },
    create: { employeeId: input.employeeId, date, status: "PRESENT", checkIn },
    update: { checkIn, status: !existing || existing.status === "ABSENT" ? "PRESENT" : existing.status },
  });
  return { late: minutesLate(checkIn, employee.schedule?.inTime), time: input.time };
}
