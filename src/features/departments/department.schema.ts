import { z } from "zod";

export const departmentSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().max(20).optional(),
  description: z.string().trim().max(500).optional(),
});

export type DepartmentInput = z.infer<typeof departmentSchema>;
