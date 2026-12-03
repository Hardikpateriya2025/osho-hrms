import { prisma } from "@/lib/db/prisma";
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
  return prisma.employee.create({
    data: {
      ...data,
      email: data.email || null,
      phone: data.phone || null,
      shiftId: data.shiftId || null,
    },
  });
}

export async function updateEmployee(
  id: string,
  data: UpdateEmployeeInput
) {
  return prisma.employee.update({
    where: { id },
    data: {
      ...data,
      email: data.email === "" ? null : data.email,
      phone: data.phone === "" ? null : data.phone,
      shiftId: data.shiftId === "" ? null : data.shiftId,
    },
  });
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
