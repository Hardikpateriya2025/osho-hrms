import { z } from "zod";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}, "Invalid date");

export const createLeaveSchema = z.object({
  employeeId: z.string().min(1),
  startDate: dateSchema,
  endDate: dateSchema,
  reason: z.string().trim().min(3).max(1000),
}).refine(
  (data) => data.endDate >= data.startDate,
  { message: "End date must be on or after start date.", path: ["endDate"] }
);

export const reviewLeaveSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(500).optional(),
});

export type CreateLeaveInput = z.infer<typeof createLeaveSchema>;
export type ReviewLeaveInput = z.infer<typeof reviewLeaveSchema>;
