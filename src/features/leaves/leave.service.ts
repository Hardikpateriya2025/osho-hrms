import { prisma } from "@/lib/db/prisma";
import type {
  CreateLeaveInput,
  ReviewLeaveInput,
} from "./leave.schema";

export async function getLeaveRequests(status?: string) {
  return prisma.leaveRequest.findMany({
    where: status
      ? { status: status as "PENDING" | "APPROVED" | "REJECTED" }
      : undefined,
    include: {
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          department: { select: { name: true } },
        },
      },
      reviewedBy: {
        select: { id: true, name: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createLeaveRequest(data: CreateLeaveInput) {
  return prisma.leaveRequest.create({
    data: {
      employeeId: data.employeeId,
      startDate: new Date(`${data.startDate}T00:00:00.000Z`),
      endDate: new Date(`${data.endDate}T00:00:00.000Z`),
      reason: data.reason,
    },
  });
}

export async function reviewLeaveRequest(
  id: string,
  adminId: string,
  data: ReviewLeaveInput
) {
  const result = await prisma.leaveRequest.updateMany({
    where: {
      id,
      status: "PENDING",
    },
    data: {
      status: data.status,
      reviewedById: adminId,
      reviewedAt: new Date(),
      reviewNote: data.reviewNote || null,
    },
  });

  if (result.count === 0) return null;

  return prisma.leaveRequest.findUnique({
    where: { id },
    include: {
      employee: {
        select: {
          employeeCode: true,
          firstName: true,
          lastName: true,
        },
      },
      reviewedBy: {
        select: { id: true, name: true },
      },
    },
  });
}
