import { z } from "zod";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional();

export const profileFieldsSchema = z.object({
  address: optionalText(300),
  location: optionalText(100),
  emergencyContactName: optionalText(100),
  emergencyContactPhone: optionalText(20),
  emergencyContactRelation: optionalText(50),
  bankName: optionalText(100),
  bankAccountHolder: optionalText(100),
  bankAccountNumber: z
    .union([z.string().trim().regex(/^\d{6,20}$/, "Account number must be 6-20 digits"), z.literal("")])
    .optional(),
  bankIfsc: z
    .union([z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC code"), z.literal("")])
    .optional(),
});

export const updateProfileSchema = profileFieldsSchema.extend({
  reportingManagerId: z.string().nullable().optional(),
});

export type ProfileFields = z.infer<typeof profileFieldsSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

/** Converts "" to null so cleared fields are removed from the database. */
export function cleanFields(data: ProfileFields) {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [key, value === "" ? null : value])
  ) as Record<keyof ProfileFields, string | null | undefined>;
}
