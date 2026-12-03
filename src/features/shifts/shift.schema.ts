import { z } from "zod";

export const shiftSchema = z.object({
  name: z.string().trim().min(2).max(100),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

export const updateShiftSchema = shiftSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export type ShiftInput = z.infer<typeof shiftSchema>;
export type UpdateShiftInput = z.infer<typeof updateShiftSchema>;
