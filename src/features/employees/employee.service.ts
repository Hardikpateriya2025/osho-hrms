import { prisma } from "@/lib/db/prisma";
import { todayIST, toUtcDate } from "@/lib/api";
import type {
  EmployeeInput,
  UpdateEmployeeInput,
} from "./employee.schema";

export async function getEmployees(search?: string) {
  return prisma.employee.findMany({
    where: search
      ? {
          OR: [
            { employeeCode: { contains: search, mode: "insensitive" } },
            { firstName: { contains: search, mode: "insensitive" } },
            { lastName: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
          ],
        }
      : undefined,
    include: {
      department: { select: { id: true, name: true } },
      shift: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createEmployee(data: EmployeeInput) {
  const employee = await prisma.employee.create({
    data: {
      ...data,
      email: data.email === "" ? null : data.email,
      phone: data.phone === "" ? null : data.phone,
      shiftId: data.shiftId === "" ? null : data.shiftId,
    },
    include: { department: { select: { name: true } } },
  });

  await prisma.employmentHistory.create({
    data: {
      employeeId: employee.id,
      effectiveDate: employee.dateOfJoining,
      department: employee.department.name,
      designation: employee.designation,
      note: "Joined",
    },
  });

  return employee;
}

export async function updateEmployee(
  id: string,
  data: UpdateEmployeeInput
) {
  const before = await prisma.employee.findUnique({
    where: { id },
    include: { department: { select: { name: true } } },
  });

  const employee = await prisma.employee.update({
    where: { id },
    data: {
      ...data,
      email: data.email === "" ? null : data.email,
      phone: data.phone === "" ? null : data.phone,
      shiftId: data.shiftId === "" ? null : data.shiftId,
    },
    include: {
      department: { select: { name: true } },
      reportingManager: { select: { firstName: true, lastName: true } },
    },
  });

  if (
    before &&
    (before.departmentId !== employee.departmentId ||
      before.designation !== employee.designation)
  ) {
    await prisma.employmentHistory.create({
      data: {
        employeeId: id,
        effectiveDate: toUtcDate(todayIST()),
        department: employee.department.name,
        designation: employee.designation,
        reportingManager: employee.reportingManager
          ? `${employee.reportingManager.firstName} ${employee.reportingManager.lastName}`.trim()
          : null,
        note:
          before.departmentId !== employee.departmentId
            ? "Department changed"
            : "Designation changed",
      },
    });
  }

  return employee;
}

export async function deactivateEmployee(id: string) {
  return prisma.employee.update({
    where: { id },
    data: {
      status: "INACTIVE",
      dateOfLeaving: new Date(),
    },
  });
}

export async function reactivateEmployee(id: string) {
  return prisma.employee.update({
    where: { id },
    data: {
      status: "ACTIVE",
      dateOfLeaving: null,
    },
  });
}
