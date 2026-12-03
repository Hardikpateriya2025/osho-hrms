import { z } from "zod";

const dateSchema = z.string().refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}, "Invalid date");

export const attendanceSchema = z.object({
  employeeId: z.string().min(1),
  date: dateSchema,
  status: z.enum(["PRESENT", "ABSENT", "HALF_DAY"]),
  checkIn: z.string().datetime().nullable().optional(),
  checkOut: z.string().datetime().nullable().optional(),
  remarks: z.string().trim().max(500).nullable().optional(),
});

export type AttendanceInput = z.infer<typeof attendanceSchema>;
