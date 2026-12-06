import { prisma } from "@/lib/db/prisma";
import { ApiError } from "@/lib/api";
import type { SaveScheduleInput } from "./schedule.schema";

type Extra = Record<string, string>;

export async function getColumns() {
  return prisma.scheduleColumn.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true },
  });
}

export async function getSchedule() {
  const [columns, employees] = await Promise.all([
    getColumns(),
    prisma.employee.findMany({
      where: { status: "ACTIVE" },
      orderBy: { employeeCode: "asc" },
      select: {
        id: true,
        employeeCode: true,
        firstName: true,
        lastName: true,
        department: { select: { name: true } },
        salary: { select: { monthlySalary: true } },
        schedule: true,
      },
    }),
  ]);

  return {
    columns,
    rows: employees.map((e) => ({
      employee: {
        id: e.id,
        employeeCode: e.employeeCode,
        name: `${e.firstName} ${e.lastName}`,
        department: e.department.name,
        monthlySalary: e.salary ? Number(e.salary.monthlySalary) : null,
      },
      schedule: e.schedule
        ? {
            inTime: e.schedule.inTime,
            outTime: e.schedule.outTime,
            lunchMinutes: e.schedule.lunchMinutes,
            extra: (e.schedule.extra ?? {}) as Extra,
          }
        : null,
    })),
  };
}

export async function saveSchedule(employeeId: string, data: SaveScheduleInput) {
  const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!employee) throw new ApiError("Employee not found.", 404);

  // Keep only values for columns that exist (active or hidden), drop unknown keys.
  const known = new Set(
    (await prisma.scheduleColumn.findMany({ select: { id: true } })).map((c) => c.id)
  );
  const existing = await prisma.employeeSchedule.findUnique({ where: { employeeId } });
  const merged: Extra = { ...((existing?.extra ?? {}) as Extra) };
  for (const [key, value] of Object.entries(data.extra)) {
    if (known.has(key)) merged[key] = value;
  }

  return prisma.employeeSchedule.upsert({
    where: { employeeId },
    create: {
      employeeId,
      inTime: data.inTime,
      outTime: data.outTime,
      lunchMinutes: data.lunchMinutes,
      extra: merged,
    },
    update: {
      inTime: data.inTime,
      outTime: data.outTime,
      lunchMinutes: data.lunchMinutes,
      extra: merged,
    },
  });
}

export async function createColumn(name: string) {
  const sameName = await prisma.scheduleColumn.findUnique({ where: { name } });
  if (sameName) {
    if (sameName.isActive) throw new ApiError("A column with this name already exists.", 409);
    return prisma.scheduleColumn.update({
      where: { id: sameName.id },
      data: { isActive: true },
    });
  }

  const last = await prisma.scheduleColumn.aggregate({ _max: { sortOrder: true } });
  return prisma.scheduleColumn.create({
    data: { name, sortOrder: (last._max.sortOrder ?? 0) + 1 },
  });
}

export async function updateColumn(
  id: string,
  data: { name?: string; isActive?: boolean }
) {
  return prisma.scheduleColumn.update({ where: { id }, data });
}
