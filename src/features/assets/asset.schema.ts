import { z } from "zod";
import { datePattern } from "@/lib/api";

export const ASSET_TYPES = ["LAPTOP", "PHONE", "SIM", "UNIFORM", "ID_CARD", "KEY", "OTHER"] as const;

export const createAssetSchema = z.object({
  assetType: z.enum(ASSET_TYPES),
  name: z.string().trim().min(1, "Name is required").max(100),
  identifier: z.string().trim().max(100).optional().or(z.literal("")),
});

export const updateAssetSchema = z.object({ isActive: z.boolean() });

export const assignAssetSchema = z.object({
  assetId: z.string().min(1),
  employeeId: z.string().min(1),
  assignedOn: z.string().regex(datePattern, "Date must be YYYY-MM-DD"),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
});

export const returnAssetSchema = z.object({
  returnedOn: z.string().regex(datePattern, "Date must be YYYY-MM-DD"),
});
