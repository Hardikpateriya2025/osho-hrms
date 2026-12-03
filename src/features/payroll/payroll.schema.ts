import { z } from "zod";
import { monthPattern } from "@/lib/api";

export const monthSchema = z.string().regex(monthPattern, "Month must be YYYY-MM");

export const generatePayrollSchema = z.object({
  month: monthSchema,
});

export const salarySchema = z.object({
  employeeId: z.string().min(1),
  monthlySalary: z.number().min(0).max(100000000),
});

export const updatePayrollSchema = z
  .object({
    bonus: z.number().min(0).max(100000000).optional(),
    otherDeduction: z.number().min(0).max(100000000).optional(),
    remarks: z.string().trim().max(500).optional(),
    status: z.enum(["DRAFT", "FINALIZED", "PAID"]).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, "Nothing to update");

export type UpdatePayrollInput = z.infer<typeof updatePayrollSchema>;
