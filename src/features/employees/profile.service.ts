import { prisma } from "@/lib/db/prisma";
import { ApiError, todayIST, toUtcDate } from "@/lib/api";
import { cleanFields, type UpdateProfileInput } from "./profile.schema";

export async function getProfile(id: string) {
  const employee = await prisma.employee.findUnique({
    where: { id },
    include: {
      department: { select: { id: true, name: true } },
      reportingManager: { select: { id: true, firstName: true, lastName: true, employeeCode: true } },
      directReports: { select: { id: true, firstName: true, lastName: true, employeeCode: true }, where: { status: "ACTIVE" } },
      salary: { select: { monthlySalary: true } },
      employmentHistory: { orderBy: { effectiveDate: "desc" } },
      salaryHistory: { orderBy: { effectiveFrom: "desc" } },
      documents: {
        orderBy: { createdAt: "desc" },
        select: { id: true, category: true, title: true, fileName: true, size: true, createdAt: true },
      },
      assetAssignments: {
        orderBy: { assignedOn: "desc" },
        include: { asset: { select: { assetType: true, name: true, identifier: true } } },
      },
      onboarding: { select: { status: true } },
      offboarding: { select: { status: true } },
    },
  });
  if (!employee) throw new ApiError("Employee not found.", 404);

  const managers = await prisma.employee.findMany({
    where: { status: "ACTIVE", id: { not: id } },
    select: { id: true, firstName: true, lastName: true, employeeCode: true },
    orderBy: { employeeCode: "asc" },
  });

  return {
    ...employee,
    salary: employee.salary ? { monthlySalary: Number(employee.salary.monthlySalary) } : null,
    salaryHistory: employee.salaryHistory.map((h) => ({
      ...h,
      monthlySalary: Number(h.monthlySalary),
    })),
    managers,
  };
}

export async function updateProfile(id: string, input: UpdateProfileInput) {
  const employee = await prisma.employee.findUnique({
    where: { id },
    include: {
      department: { select: { name: true } },
      reportingManager: { select: { firstName: true, lastName: true } },
    },
  });
  if (!employee) throw new ApiError("Employee not found.", 404);

  const { reportingManagerId, ...fields } = input;
  const data: Record<string, unknown> = cleanFields(fields);
  let newManagerName: string | null | undefined;

  if (reportingManagerId !== undefined) {
    if (reportingManagerId === id) throw new ApiError("An employee cannot report to themselves.", 400);

    if (reportingManagerId) {
      // Walk up the chain to prevent reporting loops.
      let cursor: string | null = reportingManagerId;
      for (let i = 0; i < 25 && cursor; i++) {
        if (cursor === id) throw new ApiError("That would create a reporting loop.", 400);
        const next: { reportingManagerId: string | null } | null =
          await prisma.employee.findUnique({
            where: { id: cursor },
            select: { reportingManagerId: true },
          });
        cursor = next?.reportingManagerId ?? null;
      }
      const manager = await prisma.employee.findUnique({
        where: { id: reportingManagerId },
        select: { firstName: true, lastName: true },
      });
      if (!manager) throw new ApiError("Reporting manager not found.", 404);
      newManagerName = `${manager.firstName} ${manager.lastName}`.trim();
    } else {
      newManagerName = null;
    }
    data.reportingManagerId = reportingManagerId;
  }

  const updated = await prisma.employee.update({ where: { id }, data });

  if (reportingManagerId !== undefined && reportingManagerId !== employee.reportingManagerId) {
    await prisma.employmentHistory.create({
      data: {
        employeeId: id,
        effectiveDate: toUtcDate(todayIST()),
        department: employee.department.name,
        designation: employee.designation,
        reportingManager: newManagerName ?? null,
        note: "Reporting manager changed",
      },
    });
  }

  return updated;
}
