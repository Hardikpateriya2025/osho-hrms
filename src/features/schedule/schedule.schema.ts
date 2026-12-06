import { z } from "zod";

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:MM")
  .nullable();

export const saveScheduleSchema = z.object({
  inTime: timeSchema,
  outTime: timeSchema,
  lunchMinutes: z.number().int().min(0).max(240),
  extra: z.record(z.string(), z.string().trim().max(200)).default({}),
});

export const createColumnSchema = z.object({
  name: z.string().trim().min(1).max(40),
});

export const updateColumnSchema = z
  .object({
    name: z.string().trim().min(1).max(40).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, "Nothing to update");

export type SaveScheduleInput = z.infer<typeof saveScheduleSchema>;
