import { prisma } from "@/lib/db/prisma";
import type {
  ShiftInput,
  UpdateShiftInput,
} from "./shift.schema";

export async function getShifts() {
  return prisma.shift.findMany({
    orderBy: { createdAt: "desc" },
  });
}

export async function createShift(data: ShiftInput) {
  return prisma.shift.create({
    data,
  });
}

export async function updateShift(
  id: string,
  data: UpdateShiftInput
) {
  return prisma.shift.update({
    where: { id },
    data,
  });
}

export async function deactivateShift(id: string) {
  return prisma.shift.update({
    where: { id },
    data: { isActive: false },
  });
}
