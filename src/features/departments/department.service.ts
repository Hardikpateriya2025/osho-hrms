import { prisma } from "@/lib/db/prisma";
import type { DepartmentInput } from "./department.schema";

export async function getDepartments() {
  return prisma.department.findMany({
    orderBy: { createdAt: "desc" },
  });
}

export async function createDepartment(data: DepartmentInput) {
  return prisma.department.create({
    data: {
      name: data.name,
      code: data.code || null,
      description: data.description || null,
    },
  });
}

export async function updateDepartment(
  id: string,
  data: DepartmentInput
) {
  return prisma.department.update({
    where: { id },
    data: {
      name: data.name,
      code: data.code || null,
      description: data.description || null,
    },
  });
}

export async function deactivateDepartment(id: string) {
  return prisma.department.update({
    where: { id },
    data: { isActive: false },
  });
}
