import { prisma } from "@/lib/db/prisma";
import { ApiError, toUtcDate } from "@/lib/api";
import type { z } from "zod";
import type { assignAssetSchema, createAssetSchema } from "./asset.schema";

const fmt = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/** Why an assignment needs attention (employee resigned / left) or null. */
export function assignmentFlag(employee: {
  status: string;
  offboarding: { status: string } | null;
}) {
  if (employee.status === "INACTIVE") return "Employee has left - asset not returned";
  if (employee.offboarding?.status === "IN_PROGRESS") return "Employee is resigning - collect asset";
  return null;
}

export async function listAssets() {
  const assets = await prisma.asset.findMany({
    orderBy: [{ assetType: "asc" }, { name: "asc" }],
    include: {
      assignments: {
        where: { returnedOn: null },
        take: 1,
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
              status: true,
              offboarding: { select: { status: true } },
            },
          },
        },
      },
    },
  });

  return assets.map((a) => {
    const open = a.assignments[0];
    return {
      id: a.id,
      assetType: a.assetType,
      name: a.name,
      identifier: a.identifier,
      isActive: a.isActive,
      assignment: open
        ? {
            id: open.id,
            assignedOn: fmt(open.assignedOn),
            notes: open.notes,
            employee: {
              id: open.employee.id,
              employeeCode: open.employee.employeeCode,
              name: `${open.employee.firstName} ${open.employee.lastName}`,
            },
            flag: assignmentFlag(open.employee),
          }
        : null,
    };
  });
}

export async function createAsset(input: z.infer<typeof createAssetSchema>) {
  return prisma.asset.create({
    data: {
      assetType: input.assetType,
      name: input.name,
      identifier: input.identifier || null,
    },
  });
}

export async function setAssetActive(id: string, isActive: boolean) {
  const open = await prisma.assetAssignment.count({ where: { assetId: id, returnedOn: null } });
  if (!isActive && open > 0) throw new ApiError("Return the asset before retiring it.", 409);
  return prisma.asset.update({ where: { id }, data: { isActive } });
}

export async function assignAsset(input: z.infer<typeof assignAssetSchema>) {
  const [asset, employee] = await Promise.all([
    prisma.asset.findUnique({ where: { id: input.assetId } }),
    prisma.employee.findUnique({ where: { id: input.employeeId }, select: { status: true } }),
  ]);
  if (!asset || !asset.isActive) throw new ApiError("Asset not found or retired.", 404);
  if (!employee) throw new ApiError("Employee not found.", 404);
  if (employee.status !== "ACTIVE") throw new ApiError("Employee is not active.", 409);

  const open = await prisma.assetAssignment.count({
    where: { assetId: input.assetId, returnedOn: null },
  });
  if (open > 0) throw new ApiError("This asset is already assigned to someone.", 409);

  return prisma.assetAssignment.create({
    data: {
      assetId: input.assetId,
      employeeId: input.employeeId,
      assignedOn: toUtcDate(input.assignedOn),
      notes: input.notes || null,
    },
  });
}

export async function returnAsset(assignmentId: string, returnedOn: string) {
  const row = await prisma.assetAssignment.findUnique({ where: { id: assignmentId } });
  if (!row) throw new ApiError("Assignment not found.", 404);
  if (row.returnedOn) throw new ApiError("Asset already returned.", 409);
  const date = toUtcDate(returnedOn);
  if (date < row.assignedOn) throw new ApiError("Return date is before the assigned date.", 400);
  return prisma.assetAssignment.update({ where: { id: assignmentId }, data: { returnedOn: date } });
}

/** Number of assets still held by employees who resigned or left. */
export async function pendingReturnCount() {
  return prisma.assetAssignment.count({
    where: {
      returnedOn: null,
      employee: {
        OR: [{ status: "INACTIVE" }, { offboarding: { is: { status: "IN_PROGRESS" } } }],
      },
    },
  });
}
