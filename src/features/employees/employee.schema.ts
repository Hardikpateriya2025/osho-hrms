import { z } from "zod";

export const employeeSchema = z.object({
  employeeCode: z.string().trim().min(1).max(30),
  firstName: z.string().trim().min(2).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.union([z.string().email(), z.literal("")]).optional(),
  phone: z.string().trim().max(20).optional(),
  designation: z.string().trim().min(2).max(100),
  dateOfJoining: z.coerce.date(),
  departmentId: z.string().min(1),
  shiftId: z.string().optional(),
});

export const updateEmployeeSchema = employeeSchema.partial().extend({
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  dateOfLeaving: z.coerce.date().nullable().optional(),
});

export type EmployeeInput = z.infer<typeof employeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
