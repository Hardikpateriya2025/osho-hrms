import { prisma } from "@/lib/db/prisma";
import type { AttendanceInput } from "./attendance.schema";

export async function getDailyAttendance(date: string) {
  const selectedDate = new Date(`${date}T00:00:00.000Z`);

  return prisma.employee.findMany({
    where: {
      status: "ACTIVE",
      dateOfJoining: { lte: selectedDate },
      OR: [
        { dateOfLeaving: null },
        { dateOfLeaving: { gte: selectedDate } },
      ],
    },
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      department: { select: { name: true } },
      attendance: {
        where: { date: selectedDate },
        select: {
          id: true,
          status: true,
          checkIn: true,
          checkOut: true,
          remarks: true,
        },
      },
    },
    orderBy: { employeeCode: "asc" },
  });
}

export async function saveAttendance(data: AttendanceInput) {
  const date = new Date(`${data.date}T00:00:00.000Z`);

  return prisma.attendance.upsert({
    where: {
      employeeId_date: {
        employeeId: data.employeeId,
        date,
      },
    },
    create: {
      employeeId: data.employeeId,
      date,
      status: data.status,
      checkIn: data.checkIn ? new Date(data.checkIn) : null,
      checkOut: data.checkOut ? new Date(data.checkOut) : null,
      remarks: data.remarks || null,
    },
    update: {
      status: data.status,
      checkIn: data.checkIn ? new Date(data.checkIn) : null,
      checkOut: data.checkOut ? new Date(data.checkOut) : null,
      remarks: data.remarks || null,
    },
  });
}
