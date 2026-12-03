import { prisma } from "@/lib/db/prisma";
import { ApiError, toUtcDate } from "@/lib/api";
import type { z } from "zod";
import type {
  allocateSchema,
  createRoomSchema,
  updateRoomSchema,
} from "./accommodation.schema";

const employeeSelect = {
  id: true,
  employeeCode: true,
  firstName: true,
  lastName: true,
} as const;

export async function getRooms() {
  const rooms = await prisma.room.findMany({
    orderBy: [{ building: "asc" }, { name: "asc" }],
    include: {
      beds: {
        orderBy: { label: "asc" },
        include: {
          allocations: {
            where: { endDate: null },
            include: { employee: { select: employeeSelect } },
          },
        },
      },
    },
  });

  return rooms.map((room) => ({
    id: room.id,
    name: room.name,
    building: room.building,
    floor: room.floor,
    isActive: room.isActive,
    beds: room.beds.map((bed) => ({
      id: bed.id,
      label: bed.label,
      isActive: bed.isActive,
      occupant: bed.allocations[0]
        ? {
            allocationId: bed.allocations[0].id,
            startDate: bed.allocations[0].startDate,
            notes: bed.allocations[0].notes,
            employee: bed.allocations[0].employee,
          }
        : null,
    })),
  }));
}

export async function createRoom(data: z.infer<typeof createRoomSchema>) {
  return prisma.room.create({
    data: {
      name: data.name,
      building: data.building || null,
      floor: data.floor || null,
      beds: {
        create: Array.from({ length: data.bedCount }, (_, i) => ({
          label: `B${i + 1}`,
        })),
      },
    },
    include: { beds: true },
  });
}

export async function updateRoom(id: string, data: z.infer<typeof updateRoomSchema>) {
  return prisma.$transaction(async (tx) => {
    const room = await tx.room.findUnique({
      where: { id },
      include: { beds: { include: { allocations: { where: { endDate: null } } } } },
    });
    if (!room) throw new ApiError("Room not found.", 404);

    if (data.isActive === false && room.beds.some((b) => b.allocations.length > 0)) {
      throw new ApiError("Vacate all occupied beds before deactivating the room.", 409);
    }

    if (data.addBeds) {
      const nums = room.beds
        .map((b) => /^B(\d+)$/.exec(b.label))
        .filter((m): m is RegExpExecArray => m !== null)
        .map((m) => Number(m[1]));
      let next = (nums.length ? Math.max(...nums) : room.beds.length) + 1;
      await tx.bed.createMany({
        data: Array.from({ length: data.addBeds }, () => ({
          roomId: id,
          label: `B${next++}`,
        })),
      });
    }

    return tx.room.update({
      where: { id },
      data: {
        name: data.name,
        building: data.building !== undefined ? data.building || null : undefined,
        floor: data.floor !== undefined ? data.floor || null : undefined,
        isActive: data.isActive,
      },
    });
  });
}

export async function allocateBed(data: z.infer<typeof allocateSchema>) {
  return prisma.$transaction(
    async (tx) => {
      const bed = await tx.bed.findUnique({
        where: { id: data.bedId },
        include: { room: true },
      });
      if (!bed || !bed.isActive || !bed.room.isActive) {
        throw new ApiError("Bed not available.", 404);
      }

      const employee = await tx.employee.findUnique({ where: { id: data.employeeId } });
      if (!employee) throw new ApiError("Employee not found.", 404);
      if (employee.status !== "ACTIVE") {
        throw new ApiError("Cannot allocate a bed to an inactive employee.", 409);
      }

      const bedTaken = await tx.bedAllocation.findFirst({
        where: { bedId: data.bedId, endDate: null },
      });
      if (bedTaken) throw new ApiError("This bed is already occupied.", 409);

      const employeeHasBed = await tx.bedAllocation.findFirst({
        where: { employeeId: data.employeeId, endDate: null },
      });
      if (employeeHasBed) {
        throw new ApiError("Employee already has a bed. Vacate it first.", 409);
      }

      return tx.bedAllocation.create({
        data: {
          bedId: data.bedId,
          employeeId: data.employeeId,
          startDate: toUtcDate(data.startDate),
          notes: data.notes || null,
        },
        include: { bed: { include: { room: true } }, employee: { select: employeeSelect } },
      });
    },
    { isolationLevel: "Serializable" }
  );
}

export async function vacateBed(id: string, endDate: string) {
  const allocation = await prisma.bedAllocation.findUnique({ where: { id } });
  if (!allocation) throw new ApiError("Allocation not found.", 404);
  if (allocation.endDate) throw new ApiError("Already vacated.", 409);

  const end = toUtcDate(endDate);
  if (end < allocation.startDate) {
    throw new ApiError("End date cannot be before the start date.", 400);
  }

  return prisma.bedAllocation.update({
    where: { id },
    data: { endDate: end },
    include: {
      bed: { include: { room: true } },
      employee: { select: employeeSelect },
    },
  });
}

export async function getAllocationHistory() {
  return prisma.bedAllocation.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      bed: { include: { room: true } },
      employee: { select: employeeSelect },
    },
  });
}
