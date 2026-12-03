import { z } from "zod";
import { datePattern } from "@/lib/api";

const dateSchema = z.string().regex(datePattern, "Date must be YYYY-MM-DD");

export const createRoomSchema = z.object({
  name: z.string().trim().min(1).max(50),
  building: z.string().trim().max(50).optional(),
  floor: z.string().trim().max(20).optional(),
  bedCount: z.number().int().min(1).max(30),
});

export const updateRoomSchema = z
  .object({
    name: z.string().trim().min(1).max(50).optional(),
    building: z.string().trim().max(50).optional(),
    floor: z.string().trim().max(20).optional(),
    isActive: z.boolean().optional(),
    addBeds: z.number().int().min(1).max(30).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, "Nothing to update");

export const allocateSchema = z.object({
  bedId: z.string().min(1),
  employeeId: z.string().min(1),
  startDate: dateSchema,
  notes: z.string().trim().max(300).optional(),
});

export const vacateSchema = z.object({
  endDate: dateSchema,
});
