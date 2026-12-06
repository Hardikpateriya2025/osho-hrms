import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { ApiError } from "@/lib/api";
import { addDocument } from "@/features/documents/document.service";
import { cleanFields, profileFieldsSchema } from "@/features/employees/profile.schema";

/** Document types a new joiner may upload through the public link. */
export const JOINER_CATEGORIES = ["ID_PROOF", "BANK_PROOF", "CERTIFICATE", "OTHER"] as const;

export const createInviteSchema = z.object({
  employeeId: z.string().min(1),
  offerLetterTitle: z.string().trim().min(1).max(120).default("Offer Letter"),
  offerLetterText: z.string().trim().min(20, "Offer letter text is too short").max(10000),
  validDays: z.number().int().min(1).max(60).default(14),
});

export const signSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  agree: z.literal(true, { error: "You must accept the offer letter" }),
});

export async function listOnboarding() {
  const rows = await prisma.onboarding.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          dateOfJoining: true,
          _count: { select: { documents: true } },
        },
      },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    token: r.token,
    status: r.status,
    offerLetterTitle: r.offerLetterTitle,
    expiresAt: r.expiresAt,
    expired: r.expiresAt < new Date() && r.status === "INVITED",
    submittedAt: r.submittedAt,
    signedName: r.signedName,
    signedAt: r.signedAt,
    employee: {
      id: r.employee.id,
      employeeCode: r.employee.employeeCode,
      name: `${r.employee.firstName} ${r.employee.lastName}`,
      dateOfJoining: r.employee.dateOfJoining.toISOString().slice(0, 10),
      documents: r.employee._count.documents,
    },
  }));
}

export async function createInvite(input: z.infer<typeof createInviteSchema>) {
  const employee = await prisma.employee.findUnique({
    where: { id: input.employeeId },
    select: { id: true, onboarding: { select: { id: true } } },
  });
  if (!employee) throw new ApiError("Employee not found.", 404);
  if (employee.onboarding) throw new ApiError("An onboarding invite already exists for this employee.", 409);

  return prisma.onboarding.create({
    data: {
      employeeId: input.employeeId,
      token: randomBytes(24).toString("hex"),
      offerLetterTitle: input.offerLetterTitle,
      offerLetterText: input.offerLetterText,
      expiresAt: new Date(Date.now() + input.validDays * 86400000),
    },
  });
}

export async function markComplete(id: string) {
  const row = await prisma.onboarding.findUnique({ where: { id } });
  if (!row) throw new ApiError("Onboarding record not found.", 404);
  return prisma.onboarding.update({ where: { id }, data: { status: "COMPLETED" } });
}

export async function deleteInvite(id: string) {
  return prisma.onboarding.delete({ where: { id } });
}

// ---------- public (token based) ----------

async function loadByToken(token: string) {
  if (!/^[a-f0-9]{48}$/.test(token)) throw new ApiError("This link is not valid.", 404);
  const row = await prisma.onboarding.findUnique({
    where: { token },
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          designation: true,
          dateOfJoining: true,
          address: true,
          emergencyContactName: true,
          emergencyContactPhone: true,
          emergencyContactRelation: true,
          bankName: true,
          bankAccountHolder: true,
          bankAccountNumber: true,
          bankIfsc: true,
          department: { select: { name: true } },
          documents: {
            where: { category: { in: [...JOINER_CATEGORIES] } },
            select: { id: true, category: true, title: true, fileName: true },
          },
        },
      },
    },
  });
  if (!row) throw new ApiError("This link is not valid.", 404);
  return row;
}

function assertOpen(row: { status: string; expiresAt: Date }) {
  if (row.status === "COMPLETED") throw new ApiError("Onboarding is already completed.", 409);
  if (row.expiresAt < new Date()) throw new ApiError("This link has expired. Please contact HR.", 410);
}

export async function getJoinInfo(token: string) {
  const row = await loadByToken(token);
  assertOpen(row);
  const e = row.employee;
  return {
    status: row.status,
    name: `${e.firstName} ${e.lastName}`,
    designation: e.designation,
    department: e.department.name,
    dateOfJoining: e.dateOfJoining.toISOString().slice(0, 10),
    offerLetterTitle: row.offerLetterTitle,
    offerLetterText: row.offerLetterText,
    signedName: row.signedName,
    signedAt: row.signedAt,
    details: {
      address: e.address ?? "",
      emergencyContactName: e.emergencyContactName ?? "",
      emergencyContactPhone: e.emergencyContactPhone ?? "",
      emergencyContactRelation: e.emergencyContactRelation ?? "",
      bankName: e.bankName ?? "",
      bankAccountHolder: e.bankAccountHolder ?? "",
      bankAccountNumber: e.bankAccountNumber ?? "",
      bankIfsc: e.bankIfsc ?? "",
    },
    documents: e.documents,
  };
}

const joinerDetailsSchema = profileFieldsSchema.pick({
  address: true,
  emergencyContactName: true,
  emergencyContactPhone: true,
  emergencyContactRelation: true,
  bankName: true,
  bankAccountHolder: true,
  bankAccountNumber: true,
  bankIfsc: true,
});

export async function saveJoinDetails(token: string, body: unknown) {
  const row = await loadByToken(token);
  assertOpen(row);
  const data = joinerDetailsSchema.parse(body);
  await prisma.employee.update({ where: { id: row.employeeId }, data: cleanFields(data) });
  await prisma.onboarding.update({ where: { id: row.id }, data: { submittedAt: new Date() } });
  return { employeeId: row.employeeId };
}

export async function uploadJoinDocument(token: string, form: FormData) {
  const row = await loadByToken(token);
  assertOpen(row);
  const doc = await addDocument(row.employeeId, form, JOINER_CATEGORIES);
  await prisma.onboarding.update({ where: { id: row.id }, data: { submittedAt: new Date() } });
  return doc;
}

export async function signOffer(token: string, body: unknown, ip: string) {
  const row = await loadByToken(token);
  assertOpen(row);
  if (row.signedAt) throw new ApiError("Offer letter already signed.", 409);
  const input = signSchema.parse(body);
  await prisma.onboarding.update({
    where: { id: row.id },
    data: {
      signedName: input.fullName,
      signedAt: new Date(),
      signedIp: ip.slice(0, 64),
      status: "SIGNED",
      submittedAt: new Date(),
    },
  });
  return { employeeId: row.employeeId, name: input.fullName };
}
