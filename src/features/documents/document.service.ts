import { prisma } from "@/lib/db/prisma";
import { ApiError } from "@/lib/api";
import { DOCUMENT_CATEGORIES, readUpload } from "@/lib/files";

export async function addDocument(
  employeeId: string,
  form: FormData,
  allowedCategories: readonly string[] = DOCUMENT_CATEGORIES
) {
  const category = String(form.get("category") ?? "OTHER");
  const title = String(form.get("title") ?? "").trim().slice(0, 100);
  if (!allowedCategories.includes(category)) throw new ApiError("Invalid document type.", 400);
  if (!title) throw new ApiError("Please enter a title for the document.", 400);

  const count = await prisma.employeeDocument.count({ where: { employeeId } });
  if (count >= 40) throw new ApiError("Too many documents for this employee.", 400);

  const file = await readUpload(form.get("file"));
  return prisma.employeeDocument.create({
    data: { employeeId, category, title, ...file },
    select: { id: true, category: true, title: true, fileName: true, size: true, createdAt: true },
  });
}

export async function getDocumentFile(id: string) {
  const doc = await prisma.employeeDocument.findUnique({ where: { id } });
  if (!doc) throw new ApiError("Document not found.", 404);
  return doc;
}

export async function deleteDocument(id: string) {
  return prisma.employeeDocument.delete({
    where: { id },
    select: { id: true, title: true, employeeId: true },
  });
}
