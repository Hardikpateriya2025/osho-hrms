import { z } from "zod";
import { datePattern } from "@/lib/api";

const date = z.string().regex(datePattern, "Date must be YYYY-MM-DD");
const money = z.number().min(0).max(100000000);

export const startOffboardingSchema = z.object({
  employeeId: z.string().min(1),
  resignationDate: date.optional().or(z.literal("")),
  lastWorkingDay: date,
  noticePeriodDays: z.number().int().min(0).max(365).default(30),
  noticeServedDays: z.number().int().min(0).max(365).default(0),
  reason: z.string().trim().max(300).optional().or(z.literal("")),
});

export const updateOffboardingSchema = z.object({
  resignationDate: date.optional().or(z.literal("")),
  lastWorkingDay: date.optional(),
  noticePeriodDays: z.number().int().min(0).max(365).optional(),
  noticeServedDays: z.number().int().min(0).max(365).optional(),
  reason: z.string().trim().max(300).optional().or(z.literal("")),
  unusedLeaveDays: z.number().min(0).max(365).optional(),
  otherAdditions: money.optional(),
  otherDeductions: money.optional(),
  remarks: z.string().trim().max(500).optional().or(z.literal("")),
  action: z.enum(["SETTLE"]).optional(),
});
